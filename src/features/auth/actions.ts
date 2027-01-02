'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export interface AuthActionState {
  error: string | null;
  message?: string;
  email?: string;
  confirm?: boolean;
  recoveryRequested?: boolean;
  passwordUpdated?: boolean;
}

function readEmail(formData: FormData) {
  const submitted = formData.get('email');
  return typeof submitted === 'string' &&
    submitted.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submitted.trim())
    ? submitted.trim()
    : null;
}

async function callbackUrl(path: '/onboarding' | '/reset-password') {
  const request = await headers();
  const host = request.get('host');
  const trusted = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  const base =
    host && trusted.includes(host)
      ? `https://${host}`
      : process.env.VERCEL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL}`
        : (process.env.AUTH_SITE_URL ?? 'http://localhost:3000');
  const callback = new URL('/auth/callback', base);
  callback.searchParams.set('next', path);
  return callback.toString();
}

function deliveryError(error: { code?: string }) {
  if (error.code === 'over_email_send_rate_limit')
    return 'Wait a minute before requesting another email.';
  return 'The email could not be sent. Check the address and try again.';
}

export async function signUp(_: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = readEmail(formData);
  const password = formData.get('password');
  if (!email || typeof password !== 'string' || password.length < 6)
    return { error: 'Enter an email and a password of at least six characters.' };
  if (password !== formData.get('confirmPassword')) return { error: 'Passwords do not match.' };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: await callbackUrl('/onboarding') },
  });
  if (error) return { error: deliveryError(error) };
  if (data.session) redirect('/onboarding');
  return { error: null, email, confirm: true };
}

export async function signIn(_: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = readEmail(formData);
  const password = formData.get('password');
  if (!email || typeof password !== 'string' || !password)
    return { error: 'Enter your email and password.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error?.code === 'email_not_confirmed')
    return { error: 'Confirm your email before signing in.', confirm: true, email };
  if (error)
    return { error: 'Sign-in failed. Check your email and password or reset your password.' };
  const { data: profile } = await supabase
    .from('hair_profiles')
    .select('id,assessment')
    .maybeSingle();
  redirect(profile && profile.assessment?.complete !== false ? '/today' : '/onboarding');
}

export async function resendConfirmation(
  _: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = readEmail(formData);
  if (!email) return { error: 'Enter a valid email address.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: await callbackUrl('/onboarding') },
  });
  return error
    ? { error: deliveryError(error) }
    : { error: null, message: 'If verification is still needed, check your inbox for a new link.' };
}

export async function requestPasswordReset(
  _: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = readEmail(formData);
  if (!email) return { error: 'Enter a valid email address.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: await callbackUrl('/reset-password'),
  });
  if (error?.code === 'over_email_send_rate_limit') return { error: deliveryError(error) };
  return {
    error: null,
    message: 'If an account exists for that address, check your inbox for a reset link.',
    email,
    recoveryRequested: true,
  };
}

export async function setPassword(
  _: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const password = formData.get('password');
  if (typeof password !== 'string' || password.length < 6)
    return { error: 'Choose a password with at least six characters.' };
  if (password !== formData.get('confirmPassword')) return { error: 'Passwords do not match.' };
  const supabase = await createClient();
  const jar = await cookies();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: claims } = await supabase.auth.getClaims();
  const sessionId = claims?.claims.session_id;
  if (!user || typeof sessionId !== 'string' || jar.get('alerith-recovery')?.value !== sessionId)
    return { error: 'This reset link has expired or has already been used. Request a new one.' };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: 'Choose a different password and try again.' };
  jar.delete('alerith-recovery');
  await supabase.auth.signOut({ scope: 'local' });
  return { error: null, passwordUpdated: true, message: 'Your password has been updated. Sign in with your new password to continue.' };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
