'use client'

import { useEffect, useState } from 'react'
import { apiFetch } from './api'
import { DEFAULT_CONTACT_PHONE } from './contact-phone'
import { DEFAULT_SOCIAL_LINKS, type SocialLinks } from './social-links'

interface ContactSettings {
  phone: string
  social: SocialLinks
}

// One request per page load, shared by every component that needs the number or the links.
let cached: ContactSettings | null = null
let pending: Promise<ContactSettings> | null = null

function loadContactSettings(): Promise<ContactSettings> {
  if (!pending) {
    pending = apiFetch('/settings/contact', { credentials: 'omit' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then(
        (d) =>
          (cached = {
            phone: typeof d?.phone === 'string' && d.phone ? d.phone : DEFAULT_CONTACT_PHONE,
            social: d?.social ?? DEFAULT_SOCIAL_LINKS,
          })
      )
  }
  return pending
}

function useContactSettings(): ContactSettings | null {
  const [settings, setSettings] = useState<ContactSettings | null>(cached)
  useEffect(() => {
    if (cached) return
    let active = true
    loadContactSettings().then((s) => active && setSettings(s))
    return () => {
      active = false
    }
  }, [])
  return settings
}

/** The shop's contact number from "Sayt ayarları"; null until it has loaded. */
export function useContactPhone(): string | null {
  return useContactSettings()?.phone ?? null
}

/** The shop's social media links from "Sayt ayarları"; null until they have loaded. */
export function useSocialLinks(): SocialLinks | null {
  return useContactSettings()?.social ?? null
}

/** For one-off use outside React render (e.g. when sending an order). */
export async function getContactPhoneNow(): Promise<string> {
  return (cached ?? (await loadContactSettings())).phone
}
