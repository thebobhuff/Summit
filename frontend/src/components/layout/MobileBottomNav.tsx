'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Home, Mail, CheckSquare, Sparkles, Calendar } from 'lucide-react';

interface NavItem {
  label: string;
  icon: React.ReactNode;
  href: string;
  matchPaths?: string[];
}

const navItems: NavItem[] = [
  {
    label: 'Home',
    icon: <Home className="h-5 w-5" />,
    href: '/dashboard',
    matchPaths: ['/dashboard', '/'],
  },
  {
    label: 'Inbox',
    icon: <Mail className="h-5 w-5" />,
    href: '/inbox',
    matchPaths: ['/inbox'],
  },
  {
    label: 'Tasks',
    icon: <CheckSquare className="h-5 w-5" />,
    href: '/tasks',
    matchPaths: ['/tasks'],
  },
  {
    label: 'Intel',
    icon: <Sparkles className="h-5 w-5" />,
    href: '/intelligence',
    matchPaths: ['/intelligence'],
  },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  const isActive = (item: NavItem) => {
    if (item.matchPaths) {
      return item.matchPaths.some((path) => pathname.startsWith(path));
    }
    return pathname === item.href;
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background border-t border-border md:hidden safe-area-pb">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item) => {
          const active = isActive(item);
          return (
            <button
              key={item.href}
              onClick={() => router.push(item.href)}
              className={`flex flex-col items-center justify-center flex-1 h-full min-w-[64px] min-h-[48px] transition-colors ${
                active
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
            >
              <span
                className={`${
                  active ? 'scale-110' : ''
                } transition-transform duration-150`}
              >
                {item.icon}
              </span>
              <span className="text-xs mt-1 font-medium">{item.label}</span>
              {active && (
                <span className="absolute bottom-1 w-1 h-1 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
