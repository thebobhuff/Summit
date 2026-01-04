'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import {
  Home,
  Mail,
  CheckSquare,
  Sparkles,
  Settings,
  Plus,
  LogOut,
  RefreshCw,
  Archive,
  Star,
} from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';

interface CommandAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  shortcut?: string;
  onSelect: () => void;
  group: 'navigation' | 'actions' | 'email' | 'tasks' | 'account';
}

export function CommandBar() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { signOut } = useAuth();

  // Toggle command bar with keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const closeAndNavigate = useCallback(
    (path: string) => {
      setOpen(false);
      router.push(path);
    },
    [router]
  );

  const closeAndAction = useCallback((action: () => void) => {
    setOpen(false);
    action();
  }, []);

  const actions: CommandAction[] = [
    // Navigation
    {
      id: 'nav-dashboard',
      label: 'Go to Dashboard',
      icon: <Home className="h-4 w-4" />,
      shortcut: 'G D',
      onSelect: () => closeAndNavigate('/dashboard'),
      group: 'navigation',
    },
    {
      id: 'nav-inbox',
      label: 'Go to Inbox',
      icon: <Mail className="h-4 w-4" />,
      shortcut: 'G I',
      onSelect: () => closeAndNavigate('/inbox'),
      group: 'navigation',
    },
    {
      id: 'nav-tasks',
      label: 'Go to Tasks',
      icon: <CheckSquare className="h-4 w-4" />,
      shortcut: 'G T',
      onSelect: () => closeAndNavigate('/tasks'),
      group: 'navigation',
    },
    {
      id: 'nav-intelligence',
      label: 'Go to Intelligence',
      icon: <Sparkles className="h-4 w-4" />,
      shortcut: 'G N',
      onSelect: () => closeAndNavigate('/intelligence'),
      group: 'navigation',
    },
    {
      id: 'nav-settings',
      label: 'Go to Settings',
      icon: <Settings className="h-4 w-4" />,
      shortcut: 'G S',
      onSelect: () => closeAndNavigate('/settings'),
      group: 'navigation',
    },

    // Actions
    {
      id: 'action-new-task',
      label: 'Create New Task',
      icon: <Plus className="h-4 w-4" />,
      shortcut: 'N T',
      onSelect: () => closeAndNavigate('/tasks?new=true'),
      group: 'actions',
    },
    {
      id: 'action-refresh',
      label: 'Refresh Data',
      icon: <RefreshCw className="h-4 w-4" />,
      shortcut: 'R',
      onSelect: () => closeAndAction(() => window.location.reload()),
      group: 'actions',
    },

    // Email shortcuts
    {
      id: 'email-focus',
      label: 'View Focus Emails',
      icon: <Star className="h-4 w-4" />,
      onSelect: () => closeAndNavigate('/inbox?category=FOCUS'),
      group: 'email',
    },
    {
      id: 'email-archived',
      label: 'View Archived Emails',
      icon: <Archive className="h-4 w-4" />,
      onSelect: () => closeAndNavigate('/inbox?archived=true'),
      group: 'email',
    },

    // Account
    {
      id: 'account-signout',
      label: 'Sign Out',
      icon: <LogOut className="h-4 w-4" />,
      onSelect: () => closeAndAction(signOut),
      group: 'account',
    },
  ];

  const navigationActions = actions.filter((a) => a.group === 'navigation');
  const quickActions = actions.filter((a) => a.group === 'actions');
  const emailActions = actions.filter((a) => a.group === 'email');
  const accountActions = actions.filter((a) => a.group === 'account');

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <Command className="rounded-lg border shadow-md">
        <CommandInput placeholder="Type a command or search..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>

          <CommandGroup heading="Navigation">
            {navigationActions.map((action) => (
              <CommandItem
                key={action.id}
                onSelect={action.onSelect}
                className="flex items-center gap-2"
              >
                {action.icon}
                <span>{action.label}</span>
                {action.shortcut && (
                  <span className="ml-auto text-xs text-gray-400">
                    {action.shortcut}
                  </span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>

          <CommandSeparator />

          <CommandGroup heading="Quick Actions">
            {quickActions.map((action) => (
              <CommandItem
                key={action.id}
                onSelect={action.onSelect}
                className="flex items-center gap-2"
              >
                {action.icon}
                <span>{action.label}</span>
                {action.shortcut && (
                  <span className="ml-auto text-xs text-gray-400">
                    {action.shortcut}
                  </span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>

          <CommandSeparator />

          <CommandGroup heading="Email">
            {emailActions.map((action) => (
              <CommandItem
                key={action.id}
                onSelect={action.onSelect}
                className="flex items-center gap-2"
              >
                {action.icon}
                <span>{action.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>

          <CommandSeparator />

          <CommandGroup heading="Account">
            {accountActions.map((action) => (
              <CommandItem
                key={action.id}
                onSelect={action.onSelect}
                className="flex items-center gap-2"
              >
                {action.icon}
                <span>{action.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
