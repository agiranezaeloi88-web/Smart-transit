import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { pool } from '../db.js';
import { requireAuth, cookieOptions } from '../middleware/requireAuth.js';

const router = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a little and try again.' }
});

function issueSession(res, user) {
  const token = jwt.sign(
    { email: user.email },
    process.env.JWT_SECRET,
    { subject: String(user.id), expiresIn: '7d', issuer: 'smarttransit-rwanda' }
  );
  res.cookie('smarttransit_session', token, cookieOptions());
}

function publicUser(user) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    gender: user.gender,
    nationality: user.nationality
  };
}

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) {
      return res.status(503).json({ error: 'Account services are not configured yet.' });
    }
    const { fullName, email, password, gender = null, nationality = 'Rwanda' } = req.body ?? {};
    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 100) {
      return res.status(400).json({ error: 'Enter a name between 2 and 100 characters.' });
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 10 || password.length > 72) {
      return res.status(400).json({ error: 'Your password must contain between 10 and 72 characters.' });
    }
    const allowedGenders = ['Female', 'Male', 'Prefer not to say', null];
    if (!allowedGenders.includes(gender)) return res.status(400).json({ error: 'Choose a valid gender option.' });
    if (typeof nationality !== 'string' || !['Rwanda', 'Other'].includes(nationality)) {
      return res.status(400).json({ error: 'Choose a valid nationality option.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, gender, nationality)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, email, gender, nationality`,
      [fullName.trim(), email.trim().toLowerCase(), passwordHash, gender, nationality]
    );
    const user = result.rows[0];
    issueSession(res, user);
    return res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'An account with this email already exists.' });
    next(error);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) {
      return res.status(503).json({ error: 'Account services are not configured yet.' });
    }
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(400).json({ error: 'Enter your email address and password.' });
    }
    const result = await pool.query(
      'SELECT id, full_name, email, password_hash, gender, nationality FROM users WHERE email = $1',
      [email.trim().toLowerCase()]
    );
    const user = result.rows[0];
    const valid = user ? await bcrypt.compare(password, user.password_hash) : false;
    if (!valid) return res.status(401).json({ error: 'Email or password is incorrect.' });
    issueSession(res, user);
    return res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, gender, nationality FROM users WHERE id = $1',
      [req.user.id]
    );
    if (!result.rowCount) return res.status(401).json({ error: 'Account not found.' });
    return res.json({ user: publicUser(result.rows[0]) });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie('smarttransit_session', { ...cookieOptions(), maxAge: undefined });
  res.status(204).end();
});

export default router;
