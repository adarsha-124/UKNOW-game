import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getGuestSessionId, setGuestSessionId } from './session';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-key'),
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    })
  : null;

/**
 * Ensures an anonymous Supabase session (if configured and enabled on project)
 * and syncs the stable player ID into localStorage for seat recovery.
 */
export async function ensurePlayerIdentity(): Promise<{
  playerId: string;
  hasSupabaseAuth: boolean;
}> {
  if (!supabase) {
    return { playerId: getGuestSessionId(), hasSupabaseAuth: false };
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user?.id) {
      setGuestSessionId(sessionData.session.user.id);
      return { playerId: sessionData.session.user.id, hasSupabaseAuth: true };
    }

    const { data: anonData, error } = await supabase.auth.signInAnonymously();
    if (!error && anonData.user?.id) {
      setGuestSessionId(anonData.user.id);
      return { playerId: anonData.user.id, hasSupabaseAuth: true };
    }
  } catch {
    // Fall back to localStorage guest session if anonymous auth is disabled
  }

  return { playerId: getGuestSessionId(), hasSupabaseAuth: false };
}
