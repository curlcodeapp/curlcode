import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const code = query.get('code');
  const next = query.get('next') === '/reset-password' ? '/reset-password' : '/onboarding';
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Recovery links must use the dedicated token-hash verification route.
      // A generic PKCE code must not be sufficient to obtain recovery permission.
      if (next === '/reset-password') return NextResponse.redirect(new URL('/login?notice=link', request.url));
      return NextResponse.redirect(new URL(next, request.url));
    }
  }
  return NextResponse.redirect(new URL('/login?notice=link', request.url));
}
