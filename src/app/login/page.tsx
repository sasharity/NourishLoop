'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { sanitizeNextPath } from '@/lib/auth-routes';
import TurnstileWidget from '@/components/TurnstileWidget';

export default function LoginPage() {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '').trim();
    const password = String(formData.get('password') ?? '');

    setMessage('');
    setIsSubmitting(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
        options: {
          // captchaToken: captchaToken || undefined,
        },
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      const nextParam =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('next')
          : null;
      router.push(sanitizeNextPath(nextParam));
      router.refresh();
    } catch {
      setMessage('Unable to connect. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--cream)] px-4 py-12 sm:px-6 flex flex-col items-center justify-center">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Link href="/" className="mb-4 inline-flex items-center gap-2.5 text-[var(--green)] font-bold text-lg">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--green)] text-white text-sm font-bold">
              NL
            </span>
            <span>Nourish Loop</span>
          </Link>
          <span className="text-xs font-bold uppercase tracking-widest text-[var(--green)] mb-2">
            Welcome back
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text)]">
            Log in to your kitchen
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Pick up your meal plans, saved recipes, and shopping lists.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--white)] p-6 sm:p-8 shadow-sm">
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-semibold text-[var(--text)]"
              >
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--white)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/60 transition-colors focus:border-[var(--green)] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold text-[var(--text)]"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-[var(--green)] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--white)] px-3.5 py-2.5 pr-16 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/60 transition-colors focus:border-[var(--green)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--muted)] hover:text-[var(--green)]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <TurnstileWidget onToken={setCaptchaToken} />

            {message && (
              <p
                role="status"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-full bg-[var(--green)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--green-dark)] disabled:opacity-50"
            >
              {isSubmitting ? 'Logging in…' : 'Log in'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-[var(--muted)]">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="font-semibold text-[var(--green)] hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </main>
  );
}
