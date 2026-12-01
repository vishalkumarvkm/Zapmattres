import { NextRequest, NextResponse } from 'next/server'
import { ADMIN_COOKIE_NAME, isValidAdminSessionToken } from '@/lib/admin-auth'

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value
  const authed = await isValidAdminSessionToken(token)

  const isAdminApi = pathname.startsWith('/api/admin') && pathname !== '/api/admin/login'
  const isAdminPage = pathname.startsWith('/admin') && pathname !== '/admin/login'

  if (isAdminApi && !authed) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (isAdminPage && !authed) {
    const loginUrl = new URL('/admin/login', req.url)
    return NextResponse.redirect(loginUrl)
  }

  // Already signed in — skip the login page.
  if (pathname === '/admin/login' && authed) {
    return NextResponse.redirect(new URL('/admin', req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
}
