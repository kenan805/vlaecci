import { get, put, BlobAccessError } from '@vercel/blob'

export function blobMediaUrl(pathname: string) {
  return `/api/media/${pathname}`
}

function isPrivateStoreError(err: unknown) {
  return (
    err instanceof BlobAccessError ||
    (err instanceof Error &&
      (err.message.includes('private store') || err.message.includes('public access')))
  )
}

export async function uploadProductImage(
  buffer: Buffer,
  pathname: string,
  contentType: string
): Promise<string> {
  try {
    await put(pathname, buffer, {
      access: 'public',
      contentType,
    })
  } catch (err) {
    if (!isPrivateStoreError(err)) throw err
    await put(pathname, buffer, {
      access: 'private',
      contentType,
    })
  }

  return blobMediaUrl(pathname)
}

/**
 * Stores a file that must not be publicly readable. A store created as "public" refuses private
 * files; there the random file name keeps the blob's own address unguessable.
 */
export async function uploadPrivateImage(buffer: Buffer, pathname: string, contentType: string): Promise<void> {
  try {
    await put(pathname, buffer, { access: 'private', contentType })
  } catch {
    await put(pathname, buffer, { access: 'public', contentType })
  }
}

/** Reads a stored file whichever access mode the store uses; null when it doesn't exist. */
export async function readBlob(pathname: string) {
  for (const access of ['private', 'public'] as const) {
    try {
      const result = await get(pathname, { access })
      if (result?.stream) return result
    } catch {
      // try next access mode
    }
  }
  return null
}
