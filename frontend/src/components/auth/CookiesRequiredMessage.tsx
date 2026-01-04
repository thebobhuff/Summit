'use client';

/**
 * CookiesRequiredMessage Component
 *
 * Displays a user-friendly error message when cookies are disabled
 * or other required browser features are unavailable.
 */

import { AlertTriangle, Cookie, Settings, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

// ============================================================================
// Types
// ============================================================================

interface CookiesRequiredMessageProps {
  /** Additional issues beyond cookies */
  additionalIssues?: string[];
  /** Callback when user clicks retry */
  onRetry?: () => void;
  /** Whether to show as inline alert or full page */
  variant?: 'inline' | 'page';
}

// ============================================================================
// Browser-Specific Instructions
// ============================================================================

interface BrowserInstructions {
  name: string;
  steps: string[];
}

function getBrowserInstructions(): BrowserInstructions {
  if (typeof navigator === 'undefined') {
    return { name: 'your browser', steps: ['Open browser settings', 'Enable cookies'] };
  }

  const ua = navigator.userAgent.toLowerCase();

  if (ua.includes('chrome')) {
    return {
      name: 'Chrome',
      steps: [
        'Click the three-dot menu (⋮) in the top-right corner',
        'Select "Settings"',
        'Click "Privacy and security" in the left sidebar',
        'Click "Cookies and other site data"',
        'Select "Allow all cookies" or add this site to allowed sites',
      ],
    };
  }

  if (ua.includes('firefox')) {
    return {
      name: 'Firefox',
      steps: [
        'Click the hamburger menu (☰) in the top-right corner',
        'Select "Settings"',
        'Click "Privacy & Security" in the left sidebar',
        'Under "Cookies and Site Data", click "Manage Exceptions"',
        'Add this website and click "Allow"',
      ],
    };
  }

  if (ua.includes('safari')) {
    return {
      name: 'Safari',
      steps: [
        'Click "Safari" in the menu bar',
        'Select "Settings" (or Preferences)',
        'Click the "Privacy" tab',
        'Uncheck "Block all cookies"',
        'If using Private Browsing, exit it to enable cookies',
      ],
    };
  }

  if (ua.includes('edge')) {
    return {
      name: 'Microsoft Edge',
      steps: [
        'Click the three-dot menu (⋯) in the top-right corner',
        'Select "Settings"',
        'Click "Cookies and site permissions"',
        'Click "Cookies and site data"',
        'Turn off "Block third-party cookies" or add this site to Allow list',
      ],
    };
  }

  return {
    name: 'your browser',
    steps: [
      'Open your browser settings or preferences',
      'Find the Privacy or Security section',
      'Look for Cookie settings',
      'Enable cookies or add this site to allowed sites',
    ],
  };
}

// ============================================================================
// Inline Alert Component
// ============================================================================

function CookiesRequiredAlert({ additionalIssues, onRetry }: CookiesRequiredMessageProps) {
  return (
    <Alert variant="destructive" className="my-4">
      <Cookie className="h-4 w-4" />
      <AlertTitle>Cookies Required</AlertTitle>
      <AlertDescription className="mt-2">
        <p className="mb-2">
          Cookies are required to sign in and stay logged in. Please enable cookies in your browser settings.
        </p>
        {additionalIssues && additionalIssues.length > 0 && (
          <ul className="list-disc list-inside text-sm">
            {additionalIssues.map((issue, i) => (
              <li key={i}>{issue}</li>
            ))}
          </ul>
        )}
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry} className="mt-3">
            Try Again
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

// ============================================================================
// Full Page Component
// ============================================================================

function CookiesRequiredPage({ additionalIssues, onRetry }: CookiesRequiredMessageProps) {
  const instructions = getBrowserInstructions();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/20">
            <Cookie className="h-8 w-8 text-amber-600 dark:text-amber-400" />
          </div>
          <CardTitle className="text-2xl">Cookies Required</CardTitle>
          <CardDescription>
            Summit needs cookies enabled to keep you signed in securely.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Main message */}
          <div className="rounded-lg bg-amber-50 dark:bg-amber-900/10 p-4 text-sm">
            <div className="flex gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-amber-800 dark:text-amber-300">
                  Cookies are currently disabled
                </p>
                <p className="mt-1 text-amber-700 dark:text-amber-400">
                  Without cookies, you won&apos;t be able to sign in or stay logged in to Summit.
                </p>
              </div>
            </div>
          </div>

          {/* Additional issues */}
          {additionalIssues && additionalIssues.length > 0 && (
            <div className="rounded-lg bg-destructive/10 p-4 text-sm">
              <p className="font-medium text-destructive mb-2">Additional issues detected:</p>
              <ul className="list-disc list-inside text-destructive space-y-1">
                {additionalIssues.map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Instructions */}
          <div>
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <Settings className="h-4 w-4" />
              How to enable cookies in {instructions.name}:
            </h3>
            <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
              {instructions.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          {/* Private browsing note */}
          <div className="text-xs text-muted-foreground bg-muted p-3 rounded-lg">
            <p className="font-medium">Using Private/Incognito mode?</p>
            <p className="mt-1">
              Some browsers block cookies in private browsing. Try opening Summit in a regular
              browser window instead.
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            {onRetry && (
              <Button onClick={onRetry} className="w-full">
                I&apos;ve Enabled Cookies - Try Again
              </Button>
            )}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => window.location.reload()}
            >
              Refresh Page
            </Button>
          </div>

          {/* Help link */}
          <p className="text-center text-xs text-muted-foreground">
            Still having trouble?{' '}
            <a
              href="https://support.google.com/accounts/answer/61416"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline inline-flex items-center gap-1"
            >
              Learn more about cookies
              <ExternalLink className="h-3 w-3" />
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// Main Export
// ============================================================================

export function CookiesRequiredMessage({
  additionalIssues,
  onRetry,
  variant = 'page',
}: CookiesRequiredMessageProps) {
  if (variant === 'inline') {
    return <CookiesRequiredAlert additionalIssues={additionalIssues} onRetry={onRetry} />;
  }

  return <CookiesRequiredPage additionalIssues={additionalIssues} onRetry={onRetry} />;
}

export default CookiesRequiredMessage;
