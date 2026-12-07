import { loginRedirectUrl } from '~/utils/loginRedirectUrl'
import { authorizeNavigation } from '~~/server/services/auth/authorizeNavigation'
import type { IAuthUser } from '#shared/types/IAuthUser'

function redirectTarget(redirectTo: string, fullPath: string, expired = false) {
    return redirectTo === '/login' ? loginRedirectUrl(fullPath, expired) : redirectTo
}

export default defineNuxtRouteMiddleware(async (to) => {
    if (import.meta.server) {
        const event = useRequestEvent()
        if (!event) return
        const { appendResponseHeader } = await import('h3')
        const forwardCookies = (headers?: Headers) => {
            for (const cookie of headers?.getSetCookie?.() || []) {
                appendResponseHeader(event, 'set-cookie', cookie)
            }
        }

        try {
            const response = await $fetch.raw<IAuthUser | null>('/api/user/me', { headers: { cookie: event.headers.get('cookie') || '' } })
            forwardCookies(response.headers)
            const userData = response._data ?? null

            useState('auth:user').value = userData
            useState('auth:sessionStatus').value = userData ? 'authenticated' : 'guest'
            if (userData?.role === 'pending' && to.path !== '/') return navigateTo('/')

            const {
                shouldRedirect,
                redirectTo,
            } = authorizeNavigation(userData, to.path)
            if (shouldRedirect && redirectTo) {
                return navigateTo(redirectTarget(redirectTo, to.fullPath))
            }
        }
        catch (error) {
            forwardCookies((error as { response?: { headers?: Headers } }).response?.headers)
            if ((error as { statusCode?: number }).statusCode !== 401) {
                console.error('Server auth check error:', error)
            }
            useState('auth:user').value = null
            useState('auth:sessionStatus').value = 'guest'
            const decision = authorizeNavigation(null, to.path)
            if (decision.shouldRedirect && decision.redirectTo) {
                return navigateTo(redirectTarget(decision.redirectTo, to.fullPath))
            }
        }
        return
    }

    const {
        user,
        sessionStatus,
        sessionExpired,
    } = useAuth()

    if (sessionStatus.value === 'idle' || sessionStatus.value === 'loading') {
        return
    }

    if (user.value?.role === 'pending' && to.path !== '/') return navigateTo('/')

    const {
        shouldRedirect,
        redirectTo,
    } = authorizeNavigation(user.value, to.path)
    if (shouldRedirect && redirectTo) {
        return navigateTo(redirectTarget(redirectTo, to.fullPath, sessionExpired.value))
    }
})
