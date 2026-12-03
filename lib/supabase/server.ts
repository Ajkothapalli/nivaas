import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

// Acts as the signed-in user, so RLS decides what each admin can read and write.
export function createServerSupabase() {
  const cookieStore = cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server components can't set cookies; middleware refreshes the session instead.
          }
        },
      },
    }
  )
}

export async function getAdminUser() {
  const supabase = createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: isAdmin } = await supabase.rpc('is_admin')
  return isAdmin ? user : null
}
