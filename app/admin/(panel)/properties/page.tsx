import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { createServerSupabase } from '@/lib/supabase/server'
import { LOCALITIES } from '@/lib/constants'
import { formatRent } from '@/lib/format'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Properties' }
export const dynamic = 'force-dynamic'

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-border text-ink-muted',
  available: 'bg-accent/10 text-accent',
  reserved: 'bg-amber-100 text-amber-800',
  rented: 'bg-ink/10 text-ink',
}

interface Row {
  id: string
  title: string
  slug: string
  locality: string
  bhk: number
  rent_monthly: number
  status: string
  images: string[]
  updated_at: string
}

export default async function AdminPropertiesPage({
  searchParams,
}: {
  searchParams: { status?: string }
}) {
  const supabase = createServerSupabase()
  let query = supabase
    .from('property_listings')
    .select('id, title, slug, locality, bhk, rent_monthly, status, images, updated_at')
    .order('updated_at', { ascending: false })
  if (searchParams.status) query = query.eq('status', searchParams.status)
  const { data, error } = await query
  const rows = (data ?? []) as Row[]
  const localityName = (slug: string) => LOCALITIES.find((l) => l.slug === slug)?.name ?? slug

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-heading font-semibold text-2xl text-ink">Properties</h1>
        <Link
          href="/admin/properties/new"
          className="inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
        >
          Add property
        </Link>
      </div>

      <div className="flex gap-2 mb-4 text-sm">
        {['', 'draft', 'available', 'reserved', 'rented'].map((s) => (
          <Link
            key={s || 'all'}
            href={s ? `/admin/properties?status=${s}` : '/admin/properties'}
            className={cn(
              'px-3 py-1 rounded-full border',
              (searchParams.status ?? '') === s
                ? 'bg-ink text-white border-ink'
                : 'border-border text-ink-muted hover:text-ink'
            )}
          >
            {s ? s[0].toUpperCase() + s.slice(1) : 'All'}
          </Link>
        ))}
      </div>

      {error && (
        <p className="text-error text-sm mb-4">Couldn’t load properties: {error.message}</p>
      )}

      {rows.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl p-10 text-center">
          <p className="text-ink mb-1">No properties yet.</p>
          <p className="text-sm text-ink-muted">Add your first one to see it here.</p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-bg text-left text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Property</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Locality</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Rent</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium hidden lg:table-cell">Updated</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-border hover:bg-bg/60">
                  <td className="px-4 py-3">
                    <Link href={`/admin/properties/${p.id}`} className="flex items-center gap-3">
                      <div className="relative w-16 h-12 rounded-lg overflow-hidden bg-border shrink-0">
                        {p.images[0] && (
                          <Image
                            src={p.images[0]}
                            alt=""
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-ink hover:underline">{p.title}</p>
                        <p className="text-xs text-ink-muted">{p.bhk} BHK</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-ink-muted">
                    {localityName(p.locality)}
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell">{formatRent(p.rent_monthly)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-full text-xs font-medium capitalize',
                        STATUS_STYLES[p.status]
                      )}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 hidden lg:table-cell text-ink-muted">
                    {new Date(p.updated_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
