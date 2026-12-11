export const P2G_COOKIE_NAME = 'alpe_p2g_subid'
export const P2G_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

/** Capture any non-empty subid from the query string. */
export function getSubidFromRequest(searchParams: URLSearchParams): string | null {
  const subid = searchParams.get('subid')?.trim()
  return subid && subid.length > 0 ? subid : null
}

export function getP2GAttribution(cookieValue?: string | null): string | null {
  const value = cookieValue?.trim()
  return value && value.length > 0 ? value : null
}
