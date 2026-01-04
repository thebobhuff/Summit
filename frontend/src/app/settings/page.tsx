'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Bell, Moon, Globe, Shield, LogOut, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { api } from '@/lib/api';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

interface UserPreferences {
  displayName: string;
  email: string;
  notifications: {
    emailDigest: boolean;
    pushNotifications: boolean;
    meetingReminders: boolean;
    taskReminders: boolean;
  };
  appearance: {
    theme: 'light' | 'dark' | 'system';
    compactMode: boolean;
  };
  privacy: {
    showActivityStatus: boolean;
    shareAnalytics: boolean;
  };
  timezone: string;
}

const defaultPreferences: UserPreferences = {
  displayName: '',
  email: '',
  notifications: {
    emailDigest: true,
    pushNotifications: true,
    meetingReminders: true,
    taskReminders: true,
  },
  appearance: {
    theme: 'system',
    compactMode: false,
  },
  privacy: {
    showActivityStatus: true,
    shareAnalytics: false,
  },
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
};

export default function SettingsPage() {
  const router = useRouter();
  const [preferences, setPreferences] = useState<UserPreferences>(defaultPreferences);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    // Load user preferences
    async function loadPreferences() {
      try {
        const response = await api.get<{ success: boolean; data: Partial<UserPreferences> }>(
          '/api/user/preferences'
        );
        if (response.success && response.data) {
          setPreferences({ ...defaultPreferences, ...response.data });
        }
      } catch (error) {
        console.error('Failed to load preferences:', error);
      }
    }
    loadPreferences();
  }, []);

  const updatePreference = <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => {
    setPreferences((prev) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const updateNestedPreference = <
    K extends keyof UserPreferences,
    NK extends keyof UserPreferences[K]
  >(
    key: K,
    nestedKey: NK,
    value: UserPreferences[K][NK]
  ) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: { ...(prev[key] as Record<string, unknown>), [nestedKey]: value } as UserPreferences[K],
    }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await api.patch('/api/user/preferences', preferences);
      setHasChanges(false);
    } catch (error) {
      console.error('Failed to save preferences:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await api.post('/api/auth/logout');
      router.push('/login');
    } catch (error) {
      console.error('Failed to sign out:', error);
      router.push('/login');
    }
  };

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="container mx-auto max-w-4xl py-8 px-4">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Settings</h1>
            <p className="mt-2 text-muted-foreground">
              Manage your account settings and preferences
            </p>
          </div>

          <div className="space-y-6">
            {/* Profile Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Profile
                </CardTitle>
                <CardDescription>
                  Your personal information and account details
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="displayName">Display Name</Label>
                  <Input
                    id="displayName"
                    value={preferences.displayName}
                    onChange={(e) => updatePreference('displayName', e.target.value)}
                    placeholder="Your name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={preferences.email}
                    disabled
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground">
                    Email is managed by your Google account
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Select
                    value={preferences.timezone}
                    onValueChange={(value) => updatePreference('timezone', value)}
                  >
                    <SelectTrigger id="timezone">
                      <SelectValue placeholder="Select timezone" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="America/New_York">Eastern Time</SelectItem>
                      <SelectItem value="America/Chicago">Central Time</SelectItem>
                      <SelectItem value="America/Denver">Mountain Time</SelectItem>
                      <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                      <SelectItem value="Europe/London">London</SelectItem>
                      <SelectItem value="Europe/Paris">Paris</SelectItem>
                      <SelectItem value="Asia/Tokyo">Tokyo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Notification Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="h-5 w-5" />
                  Notifications
                </CardTitle>
                <CardDescription>
                  Configure how you receive notifications
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="emailDigest">Daily Email Digest</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive a daily summary of your tasks and emails
                    </p>
                  </div>
                  <Switch
                    id="emailDigest"
                    checked={preferences.notifications.emailDigest}
                    onCheckedChange={(checked) =>
                      updateNestedPreference('notifications', 'emailDigest', checked)
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="pushNotifications">Push Notifications</Label>
                    <p className="text-sm text-muted-foreground">
                      Get notified about important updates
                    </p>
                  </div>
                  <Switch
                    id="pushNotifications"
                    checked={preferences.notifications.pushNotifications}
                    onCheckedChange={(checked) =>
                      updateNestedPreference('notifications', 'pushNotifications', checked)
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="meetingReminders">Meeting Reminders</Label>
                    <p className="text-sm text-muted-foreground">
                      15 minute reminders before meetings
                    </p>
                  </div>
                  <Switch
                    id="meetingReminders"
                    checked={preferences.notifications.meetingReminders}
                    onCheckedChange={(checked) =>
                      updateNestedPreference('notifications', 'meetingReminders', checked)
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="taskReminders">Task Reminders</Label>
                    <p className="text-sm text-muted-foreground">
                      Notifications for upcoming task deadlines
                    </p>
                  </div>
                  <Switch
                    id="taskReminders"
                    checked={preferences.notifications.taskReminders}
                    onCheckedChange={(checked) =>
                      updateNestedPreference('notifications', 'taskReminders', checked)
                    }
                  />
                </div>
              </CardContent>
            </Card>

            {/* Appearance Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Moon className="h-5 w-5" />
                  Appearance
                </CardTitle>
                <CardDescription>
                  Customize how Summit looks
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="theme">Theme</Label>
                  <Select
                    value={preferences.appearance.theme}
                    onValueChange={(value: 'light' | 'dark' | 'system') =>
                      updateNestedPreference('appearance', 'theme', value)
                    }
                  >
                    <SelectTrigger id="theme">
                      <SelectValue placeholder="Select theme" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">Light</SelectItem>
                      <SelectItem value="dark">Dark</SelectItem>
                      <SelectItem value="system">System</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="compactMode">Compact Mode</Label>
                    <p className="text-sm text-muted-foreground">
                      Use a more condensed layout
                    </p>
                  </div>
                  <Switch
                    id="compactMode"
                    checked={preferences.appearance.compactMode}
                    onCheckedChange={(checked) =>
                      updateNestedPreference('appearance', 'compactMode', checked)
                    }
                  />
                </div>
              </CardContent>
            </Card>

            {/* Privacy Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Privacy
                </CardTitle>
                <CardDescription>
                  Control your privacy settings
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="showActivityStatus">Show Activity Status</Label>
                    <p className="text-sm text-muted-foreground">
                      Let others see when you are online
                    </p>
                  </div>
                  <Switch
                    id="showActivityStatus"
                    checked={preferences.privacy.showActivityStatus}
                    onCheckedChange={(checked) =>
                      updateNestedPreference('privacy', 'showActivityStatus', checked)
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="shareAnalytics">Share Analytics</Label>
                    <p className="text-sm text-muted-foreground">
                      Help improve Summit by sharing usage data
                    </p>
                  </div>
                  <Switch
                    id="shareAnalytics"
                    checked={preferences.privacy.shareAnalytics}
                    onCheckedChange={(checked) =>
                      updateNestedPreference('privacy', 'shareAnalytics', checked)
                    }
                  />
                </div>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex items-center justify-between">
              <Button
                variant="destructive"
                onClick={handleSignOut}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </Button>

              <Button
                onClick={handleSave}
                disabled={!hasChanges || isSaving}
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <Save className="mr-2 h-4 w-4" />
                {isSaving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
