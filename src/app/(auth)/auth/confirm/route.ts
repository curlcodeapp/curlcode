import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const tokenHash = query.get('token_hash');
  const type = query.get('type');
  if (tokenHash && (type === 'email' || type === 'recovery')) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      const response = NextResponse.redirect(new URL(type === 'recovery' ? '/reset-password' : '/onboarding', request.url));
      if (type === 'recovery') {
        const { data } = await supabase.auth.getClaims();
        const id = data?.claims.session_id;
        if (typeof id !== 'string') return NextResponse.redirect(new URL('/login?notice=link', request.url));
        response.cookies.set('alerith-recovery', id, { httpOnly: true, secure: request.nextUrl.protocol === 'https:', sameSite: 'lax', path: '/', maxAge: 900 });
      }
      return response;
    }
  }
  return NextResponse.redirect(new URL('/login?notice=link', request.url));
}
