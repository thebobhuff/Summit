'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowRight, Mail, Calendar, FileText, Zap } from 'lucide-react';
import { useEffect } from 'react';

export default function Home() {
  const router = useRouter();
  const { user, loading, signInWithGoogle } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      router.push('/dashboard');
    }
  }, [user, loading, router]);

  const features = [
    {
      icon: Mail,
      title: 'AI-Native Email',
      description: 'Automatic triage categorizes emails into Focus, Review, and Junk before you see them.',
    },
    {
      icon: Calendar,
      title: 'Unified Calendar',
      description: 'See all your meetings in one place with automatic conflict detection.',
    },
    {
      icon: FileText,
      title: 'Intelligent Tasks',
      description: 'Convert emails to tasks and delegate with automatic follow-up tracking.',
    },
    {
      icon: Zap,
      title: 'AI-Powered Drafts',
      description: 'Generate email responses in your preferred tone with a single command.',
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <span className="text-lg font-bold text-primary-foreground">S</span>
            </div>
            <span className="text-xl font-bold text-foreground">Summit</span>
          </div>

          <div className="flex items-center gap-4">
            {user ? (
              <Button
                onClick={() => router.push('/dashboard')}
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                Dashboard
              </Button>
            ) : (
              <>
                <Button
                  variant="ghost"
                  onClick={() => router.push('/login')}
                  className="text-foreground hover:bg-muted"
                >
                  Sign In
                </Button>
                <Button
                  onClick={() => router.push('/login')}
                  className="bg-accent hover:bg-accent/90 text-accent-foreground"
                >
                  Get Started
                </Button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-8 items-center">
          <div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl text-foreground">
              Your Executive Command Center
            </h1>
            <p className="mt-6 text-lg text-muted-foreground">
              Unify Email, Calendar, and Drive into one AI-powered workflow. Say goodbye to context switching and hello to focused productivity.
            </p>

            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:gap-4">
              <Button
                size="lg"
                onClick={() => router.push('/login')}
                className="bg-accent hover:bg-accent/90 text-accent-foreground gap-2"
              >
                Start Free <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-input text-foreground hover:bg-muted"
              >
                Watch Demo
              </Button>
            </div>

            <p className="mt-4 text-sm text-muted-foreground">
              No credit card required. Full access to all features.
            </p>
          </div>

          <div className="hidden lg:block">
            <Card className="bg-card border-border p-12">
              <div className="space-y-4">
                <div className="h-3 w-3/4 rounded bg-muted" />
                <div className="h-3 w-1/2 rounded bg-muted" />
                <div className="mt-6 h-32 rounded bg-muted/50" />
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="border-t border-border bg-muted/30 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-foreground sm:text-4xl">
              Designed for Executives
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Everything you need to master your productivity in one place
            </p>
          </div>

          <div className="mt-16 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <Card key={idx} className="border-border bg-card p-6">
                  <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center mb-4">
                    <Icon className="h-6 w-6 text-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">
                    {feature.title}
                  </h3>
                  <p className="mt-3 text-muted-foreground">
                    {feature.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <Card className="bg-card border-0 p-12 text-center">
          <h2 className="text-3xl font-bold text-foreground sm:text-4xl">
            Ready to take control of your day?
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Join executives who have already transformed their productivity.
          </p>
          <Button
            size="lg"
            onClick={() => router.push('/login')}
            className="mt-8 bg-accent hover:bg-accent/90 text-accent-foreground gap-2"
          >
            Get Started Now <ArrowRight className="h-4 w-4" />
          </Button>
        </Card>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-background/80 py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                  <span className="text-lg font-bold text-primary-foreground">S</span>
                </div>
                <span className="text-lg font-bold text-foreground">Summit</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Your AI-powered executive command center.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-foreground mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground">Features</a></li>
                <li><a href="#" className="hover:text-foreground">Pricing</a></li>
                <li><a href="#" className="hover:text-foreground">Security</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-foreground mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground">About</a></li>
                <li><a href="#" className="hover:text-foreground">Blog</a></li>
                <li><a href="#" className="hover:text-foreground">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-foreground mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground">Privacy</a></li>
                <li><a href="#" className="hover:text-foreground">Terms</a></li>
                <li><a href="#" className="hover:text-foreground">Cookies</a></li>
              </ul>
            </div>
          </div>
          <div className="mt-8 border-t border-border pt-8 text-center text-sm text-muted-foreground">
            <p>&copy; 2026 Summit. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
