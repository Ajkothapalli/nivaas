import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAdminUser } from '@/lib/supabase/server'
import { signOut } from '../actions'

export const metadata: Metadata = {
  title: { default: 'Admin', template: '%s | Estate360 Admin' },
  robots: { index: false, follow: false },
}

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getAdminUser()
  if (!user) redirect('/admin/login')

  return (
    <div className="min-h-screen bg-bg">
      <header className="bg-surface border-b border-border">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/admin/properties" className="font-heading font-semibold text-ink">
              Estate360 Admin
            </Link>
            <nav className="flex gap-4 text-sm">
              <Link href="/admin/properties" className="text-ink-muted hover:text-ink">
                Properties
              </Link>
              <Link href="/" className="text-ink-muted hover:text-ink" target="_blank">
                View site ↗
              </Link>
            </nav>
          </div>
          <form action={signOut} className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-ink-muted">{user.email}</span>
            <button type="submit" className="text-sm text-accent hover:underline">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">{children}</main>
    </div>
  )
}
