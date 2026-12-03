import type { Metadata } from 'next'
import Link from 'next/link'
import { PropertyForm } from '../PropertyForm'

export const metadata: Metadata = { title: 'Add property' }

export default function NewPropertyPage() {
  return (
    <div className="max-w-4xl">
      <Link href="/admin/properties" className="text-sm text-ink-muted hover:text-ink">
        ← All properties
      </Link>
      <h1 className="font-heading font-semibold text-2xl text-ink mt-2 mb-6">Add property</h1>
      <PropertyForm />
    </div>
  )
}
