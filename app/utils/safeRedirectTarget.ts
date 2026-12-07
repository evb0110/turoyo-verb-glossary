import { isPublicRoute } from '~/config/isPublicRoute'

// Allow only same-origin relative paths to protected routes as post-login targets.
export function safeRedirectTarget(raw: unknown): string {
    if (typeof raw !== 'string') return '/'
    const value = raw.trim()
    if (!value.startsWith('/') || value.startsWith('//') || /[\r\n]/u.test(value)) return '/'
    const path = value.split(/[?#]/u, 1)[0] || '/'
    if (isPublicRoute(path)) return '/'
    return value
}
