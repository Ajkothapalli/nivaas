'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Button } from '@/components/ui/Button'
import { LOCALITIES, PROPERTY_TYPES, LISTING_TYPES, FURNISHING_LABELS } from '@/lib/constants'
import type { AdminPropertyInput } from '@/lib/validation/property'
import { PhotoUploader } from './PhotoUploader'
import { saveProperty } from './actions'

type FormValues = Omit<
  AdminPropertyInput,
  'bhk' | 'area_sqft' | 'rent_monthly' | 'deposit' | 'lat' | 'lng' | 'amenities'
> & {
  bhk: string
  area_sqft: string
  rent_monthly: string
  deposit: string
  coords: string
  amenities: string
}

const EMPTY: FormValues = {
  title: '',
  slug: '',
  locality: 'gachibowli',
  address_line: '',
  coords: '',
  bhk: '2',
  area_sqft: '',
  rent_monthly: '',
  deposit: '',
  furnishing: 'semi_furnished',
  available_from: new Date().toISOString().slice(0, 10),
  amenities: '',
  description: '',
  images: [],
  status: 'draft',
  property_type: 'residential',
  listing_type: 'rent',
}

const STATUSES = [
  { value: 'draft', label: 'Draft — only visible here' },
  { value: 'available', label: 'Available — live on the site' },
  { value: 'reserved', label: 'Reserved — hidden from the site' },
  { value: 'rented', label: 'Rented — hidden from the site' },
] as const

const FIELD_LABELS: Record<string, string> = {
  title: 'Title',
  slug: 'Page URL',
  locality: 'Locality',
  address_line: 'Address',
  lat: 'Map coordinates',
  bhk: 'Bedrooms',
  area_sqft: 'Area',
  rent_monthly: 'Rent',
  deposit: 'Deposit',
  available_from: 'Available from',
  description: 'Description',
  amenities: 'Amenities',
  images: 'Photos',
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

function toValues(p?: AdminPropertyInput): FormValues {
  if (!p) return EMPTY
  return {
    ...p,
    bhk: String(p.bhk),
    area_sqft: String(p.area_sqft),
    rent_monthly: String(p.rent_monthly),
    deposit: String(p.deposit),
    coords: p.lat !== null && p.lng !== null ? `${p.lat}, ${p.lng}` : '',
    amenities: p.amenities.join(', '),
  }
}

export function PropertyForm({ initial }: { initial?: AdminPropertyInput }) {
  const router = useRouter()
  const [values, setValues] = useState<FormValues>(() => toValues(initial))
  const [slugTouched, setSlugTouched] = useState(Boolean(initial))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>()
  const [pending, startTransition] = useTransition()
  // New listings need a storage folder before they have a database id.
  const photoFolder = useMemo(() => initial?.id ?? crypto.randomUUID(), [initial?.id])

  function set<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((v) => {
      const next = { ...v, [key]: value }
      if (key === 'title' && !slugTouched) {
        const locality = LOCALITIES.find((l) => l.slug === next.locality)?.slug ?? ''
        next.slug = slugify(`${value} ${locality}`)
      }
      return next
    })
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(undefined)

    const [lat, lng] = values.coords.split(',').map((s) => parseFloat(s.trim()))
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng)
    if (values.coords.trim() && !hasCoords) {
      setErrors({ lat: 'Use the format 17.4401, 78.3489' })
      return
    }

    const payload = {
      ...values,
      id: initial?.id,
      bhk: Number(values.bhk),
      area_sqft: Number(values.area_sqft),
      rent_monthly: Number(values.rent_monthly),
      deposit: Number(values.deposit),
      lat: hasCoords ? lat : null,
      lng: hasCoords ? lng : null,
      amenities: values.amenities
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
    }

    startTransition(async () => {
      const res = await saveProperty(payload)
      if (!res.ok) {
        const fieldErrors = { ...res.fieldErrors }
        // Both coordinates share one input, which shows errors under `lat`.
        if (fieldErrors.lng) fieldErrors.lat ??= fieldErrors.lng
        delete fieldErrors.lng
        setErrors(fieldErrors)
        const names = Object.keys(fieldErrors).map((k) => FIELD_LABELS[k] ?? k)
        setMessage({
          kind: 'error',
          text: names.length ? `Check: ${names.join(', ')}.` : res.error,
        })
        return
      }
      setErrors({})
      setMessage({ kind: 'ok', text: 'Saved.' })
      if (!initial?.id) router.replace(`/admin/properties/${res.id}`)
      router.refresh()
    })
  }

  const descLen = values.description.length

  return (
    <form onSubmit={submit} className="space-y-8" noValidate>
      <section className="bg-surface border border-border rounded-2xl p-6 space-y-4">
        <h2 className="font-heading font-semibold text-lg text-ink">Basics</h2>
        <Input
          id="title"
          label="Title"
          value={values.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder="Bright 2 BHK near Gachibowli Stadium"
          error={errors.title}
        />
        <div className="grid sm:grid-cols-2 gap-4">
          <Select
            id="locality"
            label="Locality"
            value={values.locality}
            onChange={(e) => set('locality', e.target.value as FormValues['locality'])}
            error={errors.locality}
          >
            {LOCALITIES.map((l) => (
              <option key={l.slug} value={l.slug}>
                {l.name}
              </option>
            ))}
          </Select>
          <Input
            id="slug"
            label="Page URL"
            value={values.slug}
            onChange={(e) => {
              setSlugTouched(true)
              set('slug', slugify(e.target.value))
            }}
            error={errors.slug}
          />
        </div>
        <p className="text-xs text-ink-muted -mt-2">
          estate360.services/homes/{values.slug || '…'}
        </p>
        <Input
          id="address_line"
          label="Address"
          value={values.address_line}
          onChange={(e) => set('address_line', e.target.value)}
          placeholder="Flat 402, Aparna Towers, Gachibowli"
          error={errors.address_line}
        />
        <Input
          id="coords"
          label="Map coordinates"
          value={values.coords}
          onChange={(e) => set('coords', e.target.value)}
          placeholder="17.4401, 78.3489 — right-click the spot in Google Maps to copy"
          error={errors.lat}
        />
      </section>

      <section className="bg-surface border border-border rounded-2xl p-6 space-y-4">
        <h2 className="font-heading font-semibold text-lg text-ink">Home and rent</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <Select
            id="property_type"
            label="Type"
            value={values.property_type}
            onChange={(e) => set('property_type', e.target.value as FormValues['property_type'])}
          >
            {PROPERTY_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
          <Select
            id="listing_type"
            label="Listing"
            value={values.listing_type}
            onChange={(e) => set('listing_type', e.target.value as FormValues['listing_type'])}
          >
            {LISTING_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
          <Select
            id="bhk"
            label="Bedrooms"
            value={values.bhk}
            onChange={(e) => set('bhk', e.target.value)}
            error={errors.bhk}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} BHK
              </option>
            ))}
          </Select>
          <Input
            id="area_sqft"
            label="Area (sq ft)"
            inputMode="numeric"
            value={values.area_sqft}
            onChange={(e) => set('area_sqft', e.target.value.replace(/\D/g, ''))}
            error={errors.area_sqft}
          />
          <Input
            id="rent_monthly"
            label="Rent per month (₹)"
            inputMode="numeric"
            value={values.rent_monthly}
            onChange={(e) => set('rent_monthly', e.target.value.replace(/\D/g, ''))}
            error={errors.rent_monthly}
          />
          <Input
            id="deposit"
            label="Deposit (₹)"
            inputMode="numeric"
            value={values.deposit}
            onChange={(e) => set('deposit', e.target.value.replace(/\D/g, ''))}
            error={errors.deposit}
          />
          <Select
            id="furnishing"
            label="Furnishing"
            value={values.furnishing}
            onChange={(e) => set('furnishing', e.target.value as FormValues['furnishing'])}
          >
            {Object.entries(FURNISHING_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Input
            id="available_from"
            label="Available from"
            type="date"
            value={values.available_from}
            onChange={(e) => set('available_from', e.target.value)}
            error={errors.available_from}
          />
        </div>
      </section>

      <section className="bg-surface border border-border rounded-2xl p-6 space-y-4">
        <h2 className="font-heading font-semibold text-lg text-ink">Description</h2>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="description" className="text-sm font-medium text-ink">
            About this home
          </label>
          <textarea
            id="description"
            rows={5}
            value={values.description}
            onChange={(e) => set('description', e.target.value)}
            aria-describedby="description-help"
            className="block w-full rounded-lg border border-border bg-surface px-4 py-3 text-ink focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <p
            id="description-help"
            className={errors.description ? 'text-sm text-error' : 'text-xs text-ink-muted'}
          >
            {errors.description ?? `${descLen}/800 characters. At least 80 to publish.`}
          </p>
        </div>
        <Input
          id="amenities"
          label="Amenities (comma separated)"
          value={values.amenities}
          onChange={(e) => set('amenities', e.target.value)}
          placeholder="Lift, Power backup, Covered parking, Gym"
          error={errors.amenities}
        />
      </section>

      <section className="bg-surface border border-border rounded-2xl p-6 space-y-4">
        <h2 className="font-heading font-semibold text-lg text-ink">Photos</h2>
        <PhotoUploader
          folder={photoFolder}
          value={values.images}
          onChange={(urls) => set('images', urls)}
          error={errors.images}
        />
      </section>

      <section className="bg-surface border border-border rounded-2xl p-6 flex flex-col sm:flex-row sm:items-end gap-4 sticky bottom-4 shadow-lg">
        <div className="flex-1">
          <Select
            id="status"
            label="Status"
            value={values.status}
            onChange={(e) => set('status', e.target.value as FormValues['status'])}
          >
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-3">
          {message && (
            <p
              role="status"
              className={message.kind === 'ok' ? 'text-sm text-accent' : 'text-sm text-error'}
            >
              {message.text}
            </p>
          )}
          {initial?.id && values.status === 'available' && (
            <Link
              href={`/homes/${values.slug}`}
              target="_blank"
              className="text-sm text-accent hover:underline whitespace-nowrap"
            >
              View on site ↗
            </Link>
          )}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </section>
    </form>
  )
}
