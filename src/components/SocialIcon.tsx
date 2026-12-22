import { Instagram, Youtube } from 'lucide-react'
import type { SocialNetwork } from '@/lib/social-links'

export function SocialIcon({ network, size = 20 }: { network: SocialNetwork; size?: number }) {
  if (network === 'instagram') return <Instagram size={size} aria-hidden />
  if (network === 'youtube') return <Youtube size={size} aria-hidden />
  // lucide has no TikTok icon; drawn in the same outline style.
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M21 7.917v4.034a9.948 9.948 0 0 1 -5 -1.951v4.5a6.5 6.5 0 1 1 -8 -6.326v4.326a2.5 2.5 0 1 0 4 2v-11.5h4.083a6.005 6.005 0 0 0 4.917 4.917z" />
    </svg>
  )
}
