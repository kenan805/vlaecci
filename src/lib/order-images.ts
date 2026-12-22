import { mkdir, readFile, unlink, writeFile } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import { del } from '@vercel/blob'
import { readBlob, uploadPrivateImage } from './blob-upload'
import { blobStorageEnabled, type ValidatedImage } from './reviews'

/**
 * Photos customers attach to an order (usually of their own hair). They are personal: never served
 * by the public /api/media proxy, only to a signed-in admin through /api/admin/orders/images/[name].
 * The orders table keeps bare file names.
 */
export const MAX_ORDER_IMAGES = 3

const NAME = /^[\w-]+\.(jpg|png|webp)$/
const CONTENT_TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

/** Local development without Blob; deliberately outside /public. */
const localPath = (name: string) => path.join(process.cwd(), '.uploads', 'orders', name)

function parseNames(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((n): n is string => typeof n === 'string' && NAME.test(n)) : []
}

export function orderImageUrls(raw: unknown): string[] {
  return parseNames(raw).map((name) => `/api/admin/orders/images/${name}`)
}

/** Stores all photos or none. */
export async function storeOrderImages(images: ValidatedImage[]): Promise<string[]> {
  const names: string[] = []
  try {
    for (const { buffer, kind } of images) {
      const name = `${randomUUID()}.${kind.ext}`
      if (blobStorageEnabled()) {
        await uploadPrivateImage(buffer, `orders/${name}`, kind.contentType)
      } else {
        await mkdir(path.dirname(localPath(name)), { recursive: true })
        await writeFile(localPath(name), buffer)
      }
      names.push(name)
    }
    return names
  } catch (err) {
    await deleteOrderImages(names)
    throw err
  }
}

export async function readOrderImage(
  name: string
): Promise<{ body: ReadableStream<Uint8Array> | Uint8Array; contentType: string } | null> {
  const ext = name.match(NAME)?.[1]
  if (!ext) return null
  const contentType = CONTENT_TYPES[ext]
  if (blobStorageEnabled()) {
    const blob = await readBlob(`orders/${name}`)
    return blob?.stream ? { body: blob.stream, contentType } : null
  }
  const file = await readFile(localPath(name)).catch(() => null)
  return file ? { body: new Uint8Array(file), contentType } : null
}

/** Best-effort removal, given the value of orders.images. */
export async function deleteOrderImages(raw: unknown): Promise<void> {
  for (const name of parseNames(raw)) {
    try {
      if (blobStorageEnabled()) await del(`orders/${name}`)
      else await unlink(localPath(name))
    } catch (err) {
      console.error('Order image delete error:', err)
    }
  }
}
