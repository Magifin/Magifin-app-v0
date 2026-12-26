import { createBrowserClient } from '@supabase/ssr'
import { USER_DATABASE_KEY, USER_DATABASE_URL } from '@/lib/supabase/config'

let supabaseInstance: ReturnType<typeof createBrowserClient> | null = null

export function createClient() {
  // Return singleton instance to prevent recreation on every render
  if (!supabaseInstance) {
    supabaseInstance = createBrowserClient(
      USER_DATABASE_URL,
      USER_DATABASE_KEY,
    )
  }
  return supabaseInstance
}

