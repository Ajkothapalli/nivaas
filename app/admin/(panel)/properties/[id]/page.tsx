import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'
import type { AdminPropertyInput } from '@/lib/validation/property'
import { PropertyForm } from '../PropertyForm'

export const metadata: Metadata = { title: 'Edit property' }
export const dynamic = 'force-dynamic'

export default async function EditPropertyPage({ params }: { params: { id: string } }) {
  const { data } = await createServerSupabase()
    .from('property_listings')
    .select('*')
    .eq('id', params.id)
    .maybeSingle()
  if (!data) notFound()

  return (
    <div className="max-w-4xl">
      <Link href="/admin/properties" className="text-sm text-ink-muted hover:text-ink">
        ← All properties
      </Link>
      <h1 className="font-heading font-semibold text-2xl text-ink mt-2 mb-6">{data.title}</h1>
      <PropertyForm initial={data as AdminPropertyInput} />
    </div>
  )
}
