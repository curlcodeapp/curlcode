'use client';

import { useActionState, useState } from 'react';
import { GrowthRings } from '@/components/BrandArt';
import {
  requestPasswordReset,
  resendConfirmation,
  setPassword,
  signIn,
  signUp,
  type AuthActionState,
} from '@/features/auth/actions';
import Link from 'next/link';

const initial: AuthActionState = { error: null };

export function AuthForms({ expired = false }: { expired?: boolean }) {
  const [mode, setMode] = useState<'intro' | 'login' | 'signup' | 'reset'>(
    expired ? 'login' : 'intro',
  );
  const [confirmDismissed, setConfirmDismissed] = useState(false);
  const [loginState, login, signingIn] = useActionState(signIn, initial);
  const [signupState, signup, signingUp] = useActionState(signUp, initial);
  const [resetState, reset, resetting] = useActionState(requestPasswordReset, initial);
  const [resendState, resend, resending] = useActionState(resendConfirmation, initial);
  const [showPassword, setShowPassword] = useState(false);
  const state = mode === 'login' ? loginState : mode === 'signup' ? signupState : resetState;

  function switchMode(next: typeof mode) {
    setMode(next);
    setConfirmDismissed(true);
  }
  const action = mode === 'login' ? login : mode === 'signup' ? signup : reset;
  function submit(form: FormData) {
    setConfirmDismissed(false);
    action(form);
  }

  if (mode === 'intro')
    return (
      <section className="flex flex-col items-center gap-5 text-center">
        <GrowthRings animate />
        <h1 className="brand-wordmark intro-word">alerith</h1>
        <div className="editorial flex flex-wrap justify-center gap-x-3 gap-y-1 text-[clamp(0.82rem,3.8vw,1.08rem)]">
          {['to nourish.', 'to sustain.', 'to foster growth.'].map((phrase, index) => (
            <span
              key={phrase}
              className="intro-phrase"
              style={{ animationDelay: `${1100 + index * 480}ms` }}
            >
              {phrase}
            </span>
          ))}
        </div>
        <p
          className="intro-phrase text-sm tracking-wider text-[var(--citron)]"
          style={{ animationDelay: '2480ms' }}
        >
          rooted in you.
        </p>
        <button
          type="button"
          className="alerith-primary mt-5 w-full"
          onClick={() => switchMode('signup')}
        >
          Get started
        </button>
        <button
          type="button"
          className="alerith-secondary w-full"
          onClick={() => switchMode('login')}
        >
          Log in
        </button>
      </section>
    );

  if (mode === 'reset' && resetState.recoveryRequested && !confirmDismissed)
    return (
      <section className="alerith-panel alerith-water flex flex-col gap-4">
        <h1 className="alerith-title">Recovery link <em>requested.</em></h1>
        <p role="status">If an account exists for <strong>{resetState.email}</strong>, a recovery link has been sent. Check your inbox and spam folder.</p>
        <p className="alerith-muted text-sm">Only the most recent recovery link will work. If you request another link, use the newest email.</p>
        <button type="button" className="alerith-secondary" onClick={() => switchMode('reset')}>Request another link</button>
        <button type="button" className="alerith-secondary" onClick={() => switchMode('login')}>Back to log in</button>
      </section>
    );

  if (state.confirm && !confirmDismissed)
    return (
      <section className="alerith-panel alerith-water flex flex-col gap-4">
        <h1 className="alerith-title">
          Check <em>your inbox.</em>
        </h1>
        <p>
          Follow the confirmation link sent to <strong>{state.email}</strong> to continue.
        </p>
        {state.error && <p className="alerith-muted text-sm">{state.error}</p>}
        <form action={resend} className="flex flex-col gap-2">
          <input type="hidden" name="email" value={state.email} />
          <button type="submit" className="alerith-primary" disabled={resending}>
            {resending ? 'Sending…' : 'Resend email'}
          </button>
          {resendState.message && <p role="status">{resendState.message}</p>}
          {resendState.error && (
            <p role="alert" className="alerith-error">
              {resendState.error}
            </p>
          )}
        </form>
        <button type="button" className="alerith-secondary" onClick={() => switchMode('signup')}>
          Use a different email
        </button>
        <button type="button" className="alerith-secondary" onClick={() => switchMode('login')}>
          Back to log in
        </button>
      </section>
    );

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        className="alerith-secondary self-start"
        onClick={() => switchMode(mode === 'reset' ? 'login' : 'intro')}
      >
        ← Back
      </button>
      <h1 className="alerith-title">
        {mode === 'login'
          ? 'Welcome back.'
          : mode === 'signup'
            ? 'Let’s begin.'
            : 'Reset your password.'}
      </h1>
      {expired && (
        <p className="alerith-muted">
          That link could not be verified. Sign in or request a new email.
        </p>
      )}
      <form action={submit} className="grid gap-4" key={mode}>
        <label>
          Email{' '}
          <input
            className="alerith-input"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="Email"
            required
          />
        </label>
        {mode !== 'reset' && (
          <label>
            Password
            <input
              className="alerith-input"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder="Password"
              required
              minLength={mode === 'signup' ? 6 : undefined}
            />
          </label>
        )}
        {mode === 'signup' && (
          <label>
            Confirm password
            <input className="alerith-input" name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter password" minLength={6} required />
          </label>
        )}
        {mode !== 'reset' && (
          <button
            className="alerith-inline justify-self-start text-sm"
            type="button"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? 'Hide password' : 'Show password'}
          </button>
        )}
        {state.error && (
          <p className="alerith-error" role="alert">
            {state.error}
          </p>
        )}
        {state.message && <p role="status">{state.message}</p>}
        <button
          type="submit"
          className="alerith-primary"
          disabled={signingIn || signingUp || resetting}
        >
          {mode === 'login' ? 'Log In' : mode === 'signup' ? 'Create Account' : 'Send reset link'}
        </button>
      </form>
      {mode === 'login' && (
        <button type="button" className="alerith-secondary" onClick={() => switchMode('reset')}>
          Forgot password?
        </button>
      )}
      {mode !== 'reset' && (
        <button
          type="button"
          className="alerith-inline self-center"
          onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
        >
          {mode === 'login' ? 'Create an account' : 'Already have an account? Log in'}
        </button>
      )}
    </div>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(setPassword, initial);
  if (state.passwordUpdated)
    return (
      <section className="alerith-panel alerith-water flex flex-col gap-4">
        <h2 className="alerith-title">A fresh <em>start.</em></h2>
        <p role="status">{state.message}</p>
        <Link href="/login" className="alerith-primary">Log in with your new password</Link>
      </section>
    );
  return (
    <form action={action} className="flex flex-col gap-4">
      <label>
        New password
        <input type="password" name="password" className="alerith-input" autoComplete="new-password" minLength={6} required disabled={pending} />
      </label>
      <label>
        Confirm new password
        <input type="password" name="confirmPassword" className="alerith-input" autoComplete="new-password" minLength={6} required disabled={pending} />
      </label>
      {state.error && <p role="alert" className="alerith-error">{state.error}</p>}
      <button type="submit" className="alerith-primary" disabled={pending}>{pending ? 'Saving…' : 'Reset password'}</button>
      <Link href="/login" className="alerith-secondary">Back to log in</Link>
    </form>
  );
}
