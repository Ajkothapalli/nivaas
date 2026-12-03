'use server'

import { revalidatePath } from 'next/cache'
import { AdminPropertyInputSchema } from '@/lib/validation/property'
import { createServerSupabase, getAdminUser } from '@/lib/supabase/server'

export type SaveResult =
  | { ok: true; id: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }

export async function saveProperty(input: unknown): Promise<SaveResult> {
  if (!(await getAdminUser())) return { ok: false, error: 'Your session has ended. Sign in again.' }

  const parsed = AdminPropertyInputSchema.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form')
      fieldErrors[key] ??= issue.message
    }
    return { ok: false, error: 'Some fields need attention.', fieldErrors }
  }

  const supabase = createServerSupabase()
  const { data, error } = await supabase.rpc('admin_save_property', { payload: parsed.data })
  if (error) {
    if (error.code === '23505')
      return {
        ok: false,
        error: 'Another property already uses this URL slug.',
        fieldErrors: { slug: 'Already in use' },
      }
    return { ok: false, error: `Couldn’t save: ${error.message}` }
  }

  // Public pages read listings at build time; refresh them so changes show straight away.
  revalidatePath('/', 'layout')
  return { ok: true, id: data as string }
}
