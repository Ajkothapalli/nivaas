import type { Metadata } from 'next'
import { LoginForm } from './LoginForm'

export const metadata: Metadata = {
  title: 'Admin sign in',
  robots: { index: false, follow: false },
}

export default function AdminLoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-bg px-4">
      <div className="w-full max-w-sm bg-surface border border-border rounded-2xl p-8 shadow-sm">
        <h1 className="font-heading font-semibold text-2xl text-ink mb-1">Estate360 Admin</h1>
        <p className="text-sm text-ink-muted mb-6">Sign in to manage properties.</p>
        <LoginForm />
      </div>
    </main>
  )
}
