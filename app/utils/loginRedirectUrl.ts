import { safeRedirectTarget } from '~/utils/safeRedirectTarget'

export function loginRedirectUrl(fullPath: string, expired = false): string {
    const redirect = safeRedirectTarget(fullPath)
    const params = new URLSearchParams()
    if (redirect !== '/') params.set('redirect', redirect)
    if (expired) params.set('expired', '1')
    const query = params.toString()
    return query ? `/login?${query}` : '/login'
}
