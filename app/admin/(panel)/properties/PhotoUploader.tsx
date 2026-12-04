'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import { createBrowserSupabase } from '@/lib/supabase/browser'

const MAX_PHOTOS = 10
const MAX_EDGE = 1600
const TARGET_BYTES = 200 * 1024

function describeError(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e && typeof e.message === 'string' && e.message)
    return e.message
  return typeof e === 'string' ? e : 'unknown error'
}

// An <img> is used rather than createImageBitmap: iOS Safari applies the photo's
// EXIF rotation this way and copes better with large camera files.
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new window.Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('this photo format can’t be read. Try a JPEG or PNG'))
    }
    img.src = url
  })
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality))
}

// Phone photos are often 3–8 MB; the site's budget is 200 KB per image, so
// shrink and re-encode in the browser before anything is uploaded.
// Safari can't encode WebP (it quietly returns a PNG), so JPEG is the fallback.
async function compress(file: File): Promise<Blob> {
  const img = await loadImage(file)
  const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.naturalWidth * scale)
  canvas.height = Math.round(img.naturalHeight * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('this browser couldn’t process the photo')
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  const probe = await encode(canvas, 'image/webp', 0.82)
  const type = probe?.type === 'image/webp' ? 'image/webp' : 'image/jpeg'

  let quality = 0.82
  let blob: Blob | null = type === 'image/webp' ? probe : null
  while (quality >= 0.4) {
    blob ??= await encode(canvas, type, quality)
    if (blob && blob.size <= TARGET_BYTES) break
    blob = null
    quality -= 0.08
  }
  // Lowest quality still above target: keep it rather than fail; the bucket allows 2 MB.
  blob ??= await encode(canvas, type, 0.4)
  if (!blob) throw new Error('this browser couldn’t convert the photo')
  return blob
}

interface Props {
  folder: string
  value: string[]
  onChange: (urls: string[]) => void
  error?: string
}

export function PhotoUploader({ folder, value, onChange, error }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(0)
  const [uploadError, setUploadError] = useState<string>()

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return
    setUploadError(undefined)
    const room = MAX_PHOTOS - value.length
    const picked = Array.from(files).slice(0, room)
    if (files.length > room) setUploadError(`Only ${MAX_PHOTOS} photos allowed per property.`)

    const supabase = createBrowserSupabase()
    setUploading(picked.length)
    const urls: string[] = []
    for (const file of picked) {
      try {
        const blob = await compress(file)
        const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
        const path = `${folder}/${crypto.randomUUID()}.${ext}`
        const { error: upErr } = await supabase.storage
          .from('property-images')
          .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
        if (upErr) throw upErr
        urls.push(supabase.storage.from('property-images').getPublicUrl(path).data.publicUrl)
      } catch (e) {
        setUploadError(`Couldn’t upload ${file.name}: ${describeError(e)}`)
      }
      setUploading((n) => n - 1)
    }
    onChange([...value, ...urls])
    if (inputRef.current) inputRef.current.value = ''
  }

  function move(i: number, dir: -1 | 1) {
    const next = [...value]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    onChange(next)
  }

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {value.map((url, i) => (
          <div
            key={url}
            className="relative aspect-[4/3] rounded-lg overflow-hidden bg-border group"
          >
            <Image src={url} alt={`Photo ${i + 1}`} fill sizes="200px" className="object-cover" />
            {i === 0 && (
              <span className="absolute top-1.5 left-1.5 bg-accent text-white text-[11px] font-medium px-2 py-0.5 rounded-full">
                Cover
              </span>
            )}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-ink/60 px-1.5 py-1 text-white text-xs">
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  className="px-1.5 disabled:opacity-30"
                  aria-label={`Move photo ${i + 1} earlier`}
                >
                  ←
                </button>
                <button
                  type="button"
                  disabled={i === value.length - 1}
                  onClick={() => move(i, 1)}
                  className="px-1.5 disabled:opacity-30"
                  aria-label={`Move photo ${i + 1} later`}
                >
                  →
                </button>
              </div>
              <button
                type="button"
                onClick={() => onChange(value.filter((_, j) => j !== i))}
                className="px-1.5"
                aria-label={`Remove photo ${i + 1}`}
              >
                Remove
              </button>
            </div>
          </div>
        ))}

        {value.length < MAX_PHOTOS && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading > 0}
            className="aspect-[4/3] rounded-lg border-2 border-dashed border-border text-sm text-ink-muted hover:border-accent hover:text-accent disabled:opacity-60"
          >
            {uploading > 0 ? `Uploading ${uploading}…` : '+ Add photos'}
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        aria-label="Choose property photos"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <p className="text-xs text-ink-muted mt-2">
        {value.length}/{MAX_PHOTOS} photos. The first is the cover. Photos are resized to under 200
        KB before upload.
      </p>
      {(uploadError || error) && (
        <p role="alert" className="text-sm text-error mt-1">
          {uploadError ?? error}
        </p>
      )}
    </div>
  )
}
