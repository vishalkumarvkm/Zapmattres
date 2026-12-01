// ---------------------------------------------------------------------------
// Minimal cookie-session auth for /admin.
//
// This is intentionally simple (single hardcoded operator account, no user
// table) — enough to stop the catalog/orders console being open to the public
// internet. For multi-operator access with audit trails, swap this for a real
// auth provider (NextAuth, Clerk, etc.) without changing the route-protection
// shape in middleware.ts.
//
// Uses the Web Crypto API (crypto.subtle), not Node's `crypto` module,
// because middleware.ts runs on the Edge runtime, which only supports Web
// Crypto. Everything here is sync-free/async to match that API.
//
// IMPORTANT (production): set ADMIN_USERNAME, ADMIN_PASSWORD and
// ADMIN_SESSION_SECRET as real environment variables on the server instead
// of relying on the fallbacks below.
// ---------------------------------------------------------------------------

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'zapmattress2026'
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || 'zapmattress-dev-secret-change-me'

export const ADMIN_COOKIE_NAME = 'zm_admin_session'

export function verifyAdminCredentials(username: string, password: string): boolean {
  return username === ADMIN_USERNAME && password === ADMIN_PASSWORD
}

async function hmacHex(message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message))
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function createAdminSessionToken(): Promise<string> {
  return hmacHex(`${ADMIN_USERNAME}:admin-session`)
}

export async function isValidAdminSessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false
  const expected = await createAdminSessionToken()
  return token === expected
}
