'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

function CallbackContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;

    const completeSignIn = async () => {
      const success = searchParams.get('success');
      const error = searchParams.get('error');

      if (error) {
        setStatus('error');
        setTimeout(() => {
          router.push(`/login?error=${error}`);
        }, 2000);
        return;
      }

      try {
        // Supabase magic links typically redirect back with tokens in the URL hash.
        // If we don't store a session from those, `useAuth()` stays null and
        // ProtectedRoute will bounce us back to /login.
        const supabase = getSupabaseClient();

        if (typeof window !== 'undefined') {
          const hash = window.location.hash?.startsWith('#')
            ? window.location.hash.slice(1)
            : '';
          const hashParams = new URLSearchParams(hash);

          const access_token = hashParams.get('access_token');
          const refresh_token = hashParams.get('refresh_token');

          if (access_token && refresh_token) {
            await supabase.auth.setSession({ access_token, refresh_token });

            // Clean up the URL so tokens aren't left in the address bar/history.
            if (!cancelled) {
              window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
            }
          } else {
            // Support PKCE-style redirects if enabled in Supabase settings.
            const code = searchParams.get('code');
            if (code) {
              await supabase.auth.exchangeCodeForSession(code);
              if (!cancelled) {
                window.history.replaceState({}, document.title, window.location.pathname);
              }
            }
          }
        }

        // If auth state has already updated, go immediately.
        const { data } = await getSupabaseClient().auth.getSession();
        if (data.session || user || success === 'true') {
          setStatus('success');
          router.replace('/dashboard');
          return;
        }

        // Give onAuthStateChange a moment to fire.
        setTimeout(async () => {
          const { data: retry } = await getSupabaseClient().auth.getSession();
          if (!cancelled && retry.session) {
            setStatus('success');
            router.replace('/dashboard');
          } else if (!cancelled) {
            setStatus('error');
            router.replace('/login?error=auth_failed');
          }
        }, 750);
      } catch (e) {
        console.error('Callback completion failed:', e);
        if (!cancelled) {
          setStatus('error');
          router.replace('/login?error=auth_failed');
        }
      }
    };

    completeSignIn();
    return () => {
      cancelled = true;
    };
  }, [searchParams, user, router]);

  // Also handle the case where Supabase auth state changes
  useEffect(() => {
    if (!loading && user) {
      setStatus('success');
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        {status === 'loading' && (
          <>
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-accent border-t-transparent" />
            <p className="text-lg font-medium text-foreground">Completing sign in...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/20">
              <svg
                className="h-6 w-6 text-green-600 dark:text-green-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <p className="text-lg font-medium text-foreground">
              Successfully signed in!
            </p>
            <p className="text-sm text-muted-foreground">Redirecting to dashboard...</p>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <svg
                className="h-6 w-6 text-destructive"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </div>
            <p className="text-lg font-medium text-foreground">Sign in failed</p>
            <p className="text-sm text-muted-foreground">Redirecting to login page...</p>
          </>
        )}
      </div>
    </div>
  );
}

export default function CallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-accent border-t-transparent" />
        </div>
      }
    >
      <CallbackContent />
    </Suspense>
  );
}
