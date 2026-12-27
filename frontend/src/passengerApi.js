import { authClient } from './authClient.js';

// Neon SDK may expose the signed JWT on the session rather than /token.
export async function getPassengerToken() {
  let headerToken = null;
  let sessionResult;
  const isJwt = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value);

  try {
    sessionResult = await authClient.getSession({
      fetchOptions: {
        credentials: 'include',
        onSuccess: ({ response }) => {
          headerToken = response.headers.get('set-auth-jwt');
        }
      }
    });
    for (const candidate of [headerToken, sessionResult?.data?.session?.token]) {
      if (isJwt(candidate)) return candidate;
    }
  } catch {
    // Fall back to the JWT endpoint when session extraction is unavailable.
  }

  const result = await authClient.token({ fetchOptions: { credentials: 'include' } });
  if (isJwt(result?.data?.token)) return result.data.token;
  throw new Error(result?.error?.message || sessionResult?.error?.message ||
    'Your verified session could not provide a sign-in token. Sign in again and allow cookies for this site.');
}

// Protected API requests never take a user ID from the browser.
export async function passengerRequest(path, options = {}) {
  const token = await getPassengerToken();
  const response = await fetch(path, {
    ...options,
    cache: 'no-store',
    headers: { ...options.headers, Authorization: 'Bearer ' + token }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The passenger service could not complete your request.');
  return data;
}
