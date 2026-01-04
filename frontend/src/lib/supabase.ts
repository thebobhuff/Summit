import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/**
 * Create a Supabase browser client with session persistence configuration
 */
export function createClient() {
  return createBrowserClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      // Persist session in localStorage (default behavior, but explicit for clarity)
      persistSession: true,
      // Automatically refresh token before expiry
      autoRefreshToken: true,
      // Detect session from URL (for OAuth callbacks)
      detectSessionInUrl: true,
      // Storage key for session
      storageKey: 'summit-auth-token',
    },
    // Cookie options are handled by @supabase/ssr automatically
    // HttpOnly, Secure, and SameSite are set server-side
  });
}

// Singleton instance for client-side usage
let browserClient: ReturnType<typeof createBrowserClient> | null = null;

/**
 * Get the Supabase client singleton
 * Uses persistent session storage for 30-day session retention
 */
export function getSupabaseClient() {
  if (!browserClient) {
    browserClient = createClient();
  }
  return browserClient;
}

/**
 * Reset the Supabase client (for testing or re-initialization)
 */
export function resetSupabaseClient(): void {
  browserClient = null;
}

// Type exports for Supabase tables (will be generated from schema)
export type Database = {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          id: string;
          display_name: string | null;
          avatar_url: string | null;
          timezone: string;
          work_hours_start: string;
          work_hours_end: string;
          tone_preference: 'professional' | 'friendly' | 'concise' | 'formal';
          vip_senders: string[];
          onboarding_completed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['user_profiles']['Row']> & {
          id: string;
        };
        Update: Partial<Database['public']['Tables']['user_profiles']['Row']>;
      };
      emails: {
        Row: {
          id: string;
          user_id: string;
          gmail_id: string;
          thread_id: string;
          from_address: string;
          from_name: string | null;
          subject: string | null;
          snippet: string | null;
          received_at: string;
          is_read: boolean;
          is_starred: boolean;
          category: 'FOCUS' | 'REVIEW' | 'JUNK';
          category_confidence: number | null;
          has_attachments: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['emails']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['emails']['Row']>;
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          status: 'todo' | 'in_progress' | 'done' | 'waiting';
          priority: number;
          due_date: string | null;
          source: 'manual' | 'email' | 'meeting';
          delegated_to: string | null;
          position: number;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['tasks']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['tasks']['Row']>;
      };
      meetings: {
        Row: {
          id: string;
          user_id: string;
          google_event_id: string;
          title: string;
          start_time: string;
          end_time: string;
          is_all_day: boolean;
          attendees: Array<{ email: string; name?: string; response: string }>;
          has_conflict: boolean;
          meeting_link: string | null;
          location: string | null;
          dossier_content: Record<string, unknown> | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['meetings']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['meetings']['Row']>;
      };
    };
  };
};
