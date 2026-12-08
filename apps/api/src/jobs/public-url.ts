import { isIP } from 'node:net'

/** The link cannot be fetched. The user can paste the posting text instead. */
export class UnreadableLink extends Error {}

export type LookupHost = (hostname: string) => Promise<string[]>

/**
 * A Manual Job link must be a public http(s) page.
 * Rejecting private and link-local addresses stops the API from being used to
 * call machines on this network, including the cloud metadata address.
 */
export async function publicPageUrl(raw: string, lookupHost: LookupHost): Promise<URL> {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new UnreadableLink('That link is not a web address. Paste the posting text instead.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new UnreadableLink('That link is not a web address. Paste the posting text instead.')
  }
  if (url.username || url.password) {
    throw new UnreadableLink('That link cannot be read. Paste the posting text instead.')
  }

  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
    throw new UnreadableLink('That link cannot be read. Paste the posting text instead.')
  }

  const addresses = isIP(host) ? [host] : await lookupHost(host)
  if (addresses.length === 0 || addresses.some(isBlockedAddress)) {
    throw new UnreadableLink('That link cannot be read. Paste the posting text instead.')
  }
  return url
}

function isBlockedAddress(address: string): boolean {
  const ip = address.toLowerCase()
  if (ip === '::' || ip === '::1') return true
  if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) return true

  const v4 = ip.startsWith('::ffff:') ? ip.slice('::ffff:'.length) : ip
  const parts = v4.split('.').map((part) => Number(part))
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false
  }
  const [a, b] = parts
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}
