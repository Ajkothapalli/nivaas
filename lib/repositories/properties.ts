import { z } from 'zod'
import { PropertySchema, type Property } from '@/lib/validation/property'
import { supabase } from '@/lib/db/supabase'
import propertiesJson from '@/data/properties.json'

const USE_DB = process.env.NEXT_PUBLIC_USE_DB === 'true'

const jsonProperties = USE_DB ? [] : z.array(PropertySchema).parse(propertiesJson)

// Listings come from the admin console. A row that slips past its checks is
// skipped and logged rather than taking the whole page down.
async function fromDb(filter: { slug?: string; locality?: string }): Promise<Property[]> {
  let query = supabase
    .from('property_listings')
    .select('*')
    .eq('status', 'available')
    .order('updated_at', { ascending: false })
  if (filter.slug) query = query.eq('slug', filter.slug)
  if (filter.locality) query = query.eq('locality', filter.locality)

  const { data, error } = await query
  if (error) {
    console.error('properties: query failed', error.message)
    return []
  }
  return (data ?? []).flatMap((row) => {
    const parsed = PropertySchema.safeParse(row)
    if (!parsed.success) {
      console.error(`properties: skipping invalid row ${row.slug}`, parsed.error.issues)
      return []
    }
    return [parsed.data]
  })
}

export async function listAvailable(): Promise<Property[]> {
  if (USE_DB) return fromDb({})
  return jsonProperties.filter((p) => p.status === 'available')
}

export async function getBySlug(slug: string): Promise<Property | null> {
  if (USE_DB) return (await fromDb({ slug }))[0] ?? null
  return jsonProperties.find((p) => p.slug === slug) ?? null
}

export async function listByLocality(locality: string): Promise<Property[]> {
  if (USE_DB) return fromDb({ locality })
  return jsonProperties.filter((p) => p.locality === locality && p.status === 'available')
}

export async function listFeatured(limit = 6): Promise<Property[]> {
  if (USE_DB) return (await fromDb({})).slice(0, limit)
  return jsonProperties.filter((p) => p.status === 'available').slice(0, limit)
}
