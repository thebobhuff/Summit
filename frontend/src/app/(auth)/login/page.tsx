'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SessionExpiredBanner } from '@/components/auth/SessionExpiredMessage';
import { RememberMeCheckboxWithHelp } from '@/components/auth/RememberMeCheckbox';
import { getRememberMe, setRememberMe as saveRememberMe } from '@/lib/session';

export const dynamic = 'force-dynamic';

function LoginContent() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const error = searchParams.get('error');
  const missing = searchParams.get('missing');
  const sessionExpired = searchParams.get('session_expired') === 'true';

  // Remember Me state - defaults to saved preference or true
  const [rememberMe, setRememberMe] = useState<boolean>(true);

  // Load saved preference on mount
  useEffect(() => {
    setRememberMe(getRememberMe());
  }, []);

  useEffect(() => {
    if (!loading && user) {
      router.push('/dashboard');
    }
  }, [user, loading, router]);

  const handleGoogleSignIn = async () => {
    try {
      // Save Remember Me preference before redirecting
      saveRememberMe(rememberMe);
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in error:', err);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4">
            <span className="text-3xl font-bold text-foreground">Summit</span>
          </div>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>
            Sign in with your Google Workspace account to access your unified command center.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Session expired message */}
          {sessionExpired && (
            <SessionExpiredBanner
              message="Your session has expired. Please sign in again to continue where you left off."
            />
          )}

          {/* Error messages */}
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4 text-sm text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800">
              {error === 'setup_required' && missing === 'user_tokens'
                ? 'Setup required: your Supabase database is missing the user_tokens table. Apply migrations (supabase/migrations) to the Supabase project configured in the backend.'
                : error === 'auth_failed'
                ? 'Authentication failed. Please try again.'
                : error === 'no_code'
                ? 'No authorization code received.'
                : `Error: ${error}`}
            </div>
          )}

          {/* Remember Me Checkbox */}
          <RememberMeCheckboxWithHelp
            checked={rememberMe}
            onCheckedChange={setRememberMe}
          />

          <Button
            className="w-full h-14 text-lg font-semibold bg-white hover:bg-gray-50 text-gray-800 border-2 border-gray-300 shadow-lg hover:shadow-xl transition-all duration-200"
            size="lg"
            onClick={handleGoogleSignIn}
          >
            <svg className="mr-3 h-6 w-6" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Sign in with Google
          </Button>

          <p className="text-center text-sm text-muted-foreground px-4">
            By signing in, you agree to grant Summit access to your Gmail, Calendar, and Drive for
            AI-powered productivity features.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
