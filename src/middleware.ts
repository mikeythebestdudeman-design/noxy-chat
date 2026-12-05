import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  let ok = false;
  const t = req.cookies.get('token')?.value;
  if (t && process.env.JWT_SECRET) {
    try { await jwtVerify(t, new TextEncoder().encode(process.env.JWT_SECRET)); ok = true; } catch {}
  }
  const authPage = pathname === '/login' || pathname === '/register';
  if (!ok && !authPage) return NextResponse.redirect(new URL('/login', req.url));
  if (ok && authPage) return NextResponse.redirect(new URL('/', req.url));
  return NextResponse.next();
}
export const config = { matcher: ['/', '/settings', '/login', '/register'] };
