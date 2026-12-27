import { createRemoteJWKSet, jwtVerify } from 'jose';

const jwks = process.env.NEON_AUTH_JWKS_URL
  ? createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL))
  : null;

export async function requireNeonAuth(req, res, next) {
  if (!jwks || !process.env.NEON_AUTH_BASE_URL) {
    return res.status(503).json({ error: 'Account verification is not configured.' });
  }

  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';

  if (!token) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }

  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: new URL(process.env.NEON_AUTH_BASE_URL).origin
    });

    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') {
      return res.status(401).json({ error: 'Your sign-in token is incomplete.' });
    }

    req.authUser = {
      id: payload.sub,
      email: payload.email,
      name: typeof payload.name === 'string' ? payload.name : ''
    };

    return next();
  } catch {
    return res.status(401).json({ error: 'Your session is invalid or has expired. Please sign in again.' });
  }
}
