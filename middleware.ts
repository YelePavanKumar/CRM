import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  // All routes are now accessible without authentication
  // No authentication checks required
  return NextResponse.next();
}

// 👇 Middleware applies to all routes but doesn't restrict access
export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
