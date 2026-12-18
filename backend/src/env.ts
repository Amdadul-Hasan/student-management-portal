import dotenv from 'dotenv';

// Must be the first import in server.ts: other modules (e.g. routes/auth/login.ts)
// read process.env at module load, and imports are hoisted above any call in server.ts.
dotenv.config({ quiet: true });

export function getGoogleConfig() {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.GOOGLE_REDIRECT_URI,
    allowedEmailDomains: (process.env.ALLOWED_EMAIL_DOMAINS ?? '')
      .split(',')
      .map(domain => domain.trim().toLowerCase())
      .filter(domain => domain !== ''),
  };
}