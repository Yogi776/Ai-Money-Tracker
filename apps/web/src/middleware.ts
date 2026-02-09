import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const protectedPaths = [
  '/dashboard',
  '/transactions',
  '/budgets',
  '/recurring',
  '/goals',
  '/analytics',
  '/forecast',
  '/assistant',
  '/search',
  '/challenges',
  '/learn',
  '/family',
  '/reviews',
  '/settings',
  '/expense-chat',
  '/smart-tracker',
  '/loans',
];

const authPaths = ['/login', '/signup', '/forgot-password', '/reset-password'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Check for auth cookie (httpOnly JWT cookie set by backend)
  const authCookie = request.cookies.get('auth_token');
  const isAuthenticated = !!authCookie;

  // Redirect unauthenticated users away from protected routes
  const isProtected = protectedPaths.some(
    (path) => pathname === path || pathname.startsWith(path + '/')
  );

  if (isProtected && !isAuthenticated) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Redirect authenticated users away from auth pages
  const isAuthPage = authPaths.some(
    (path) => pathname === path || pathname.startsWith(path + '/')
  );

  if (isAuthPage && isAuthenticated) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public assets
     */
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\..*$).*)',
  ],
};
