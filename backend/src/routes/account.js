import { Router } from 'express';
import { pool } from '../db.js';
import { requireNeonAuth } from '../middleware/requireNeonAuth.js';

const router = Router();

async function loadOrCreateAccount(req, res, next) {
  res.set('Cache-Control', 'no-store');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const profileResult = await client.query(
      `INSERT INTO public.user_profiles (user_id, display_name)
       VALUES ($1, COALESCE(NULLIF($2, ''), split_part($3, '@', 1)))
       ON CONFLICT (user_id) DO UPDATE
       SET display_name = CASE
         WHEN EXCLUDED.display_name <> '' THEN EXCLUDED.display_name
         ELSE public.user_profiles.display_name
       END,
       updated_at = NOW()
       RETURNING user_id, display_name, phone_number, preferred_language`,
      [req.authUser.id, req.authUser.name, req.authUser.email]
    );

    // Every self-registered account starts as a passenger.
    // Agency and platform-admin roles are assigned only by trusted administrators.
    await client.query(
      `INSERT INTO public.user_roles (user_id, role)
       VALUES ($1, 'passenger')
       ON CONFLICT (user_id, role) DO NOTHING`,
      [req.authUser.id]
    );

    const rolesResult = await client.query(
      'SELECT role FROM public.user_roles WHERE user_id = $1 ORDER BY role',
      [req.authUser.id]
    );

    await client.query('COMMIT');

    return res.json({
      profile: profileResult.rows[0],
      email: req.authUser.email,
      roles: rolesResult.rows.map((row) => row.role)
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return next(error);
  } finally {
    client.release();
  }
}

router.post('/bootstrap', requireNeonAuth, loadOrCreateAccount);
router.get('/me', requireNeonAuth, loadOrCreateAccount);

// The passenger directory exposes only records explicitly verified by SmartTransit.
router.get('/agencies', requireNeonAuth, async (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  try {
    const { rows } = await pool.query(
      `SELECT id, display_name, legal_name, contact_email, contact_phone
       FROM public.transport_agencies
       WHERE status = 'verified'
       ORDER BY display_name, id`
    );
    return res.json({ agencies: rows });
  } catch (error) {
    return next(error);
  }
});

export default router;
