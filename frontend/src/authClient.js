import { createAuthClient } from '@neon/auth';

const authUrl = import.meta.env.VITE_NEON_AUTH_URL
  || 'https://ep-muddy-meadow-bj2myyo2.neonauth.c-3.eu-west-2.aws.neon.tech/neondb/auth';

export const authClient = createAuthClient(authUrl);
