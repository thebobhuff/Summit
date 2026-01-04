'use client';

import { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { MobileNav } from './MobileNav';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      <Header
        onMenuClick={() => setMobileNavOpen(true)}
        onCollapseClick={() => setCollapsed(!collapsed)}
        collapsed={collapsed}
      />

      <Sidebar collapsed={collapsed} />

      <MobileNav isOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />

      <main
        className={cn(
          "flex-1 transition-all duration-300 overflow-auto p-6",
          collapsed ? "md:pl-16" : "md:pl-64"
        )}
      >
        {children}
      </main>
    </div>
  );
}
