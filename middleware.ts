import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Runs before every page. Signed-out visitors go to /login. /login and the customer survey
 * page (/csat/...) are public. Errors show a readable message on /login instead of a 500 page.
 */
export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const path = req.nextUrl.pathname;
  const isPublic = path.startsWith('/login') || path.startsWith('/csat');

  if (!url || !key) {
    if (isPublic) return NextResponse.next();
    return NextResponse.redirect(new URL('/login?error=' + encodeURIComponent('Supabase settings are missing on this deployment. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel, then redeploy.'), req.url));
  }

  let res = NextResponse.next({ request: req });
  try {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          cookiesToSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user && !isPublic) return NextResponse.redirect(new URL('/login', req.url));
    if (user && path.startsWith('/login')) return NextResponse.redirect(new URL('/dashboard', req.url));
    return res;
  } catch (err) {
    console.error('Middleware auth check failed', err);
    if (isPublic) return res;
    return NextResponse.redirect(new URL('/login?error=' + encodeURIComponent('Could not reach the sign-in service. Please try again.'), req.url));
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
