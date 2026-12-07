import { createAuthClient } from 'better-auth/vue'
import { safeRedirectTarget } from '~/utils/safeRedirectTarget'
import type { IAuthUser } from '#shared/types/IAuthUser'

let authClient: ReturnType<typeof createAuthClient> | null = null
let revalidating: Promise<void> | null = null

function getAuthClient() {
    if (authClient) return authClient

    const baseURL = typeof window !== 'undefined'
        ? window.location.origin
        : useRuntimeConfig().public.siteUrl

    authClient = createAuthClient({ baseURL })
    return authClient
}

export const useAuth = () => {
    const client = getAuthClient()
    const user = useState<IAuthUser | null>('auth:user', () => null)
    const loading = useState<boolean>('auth:loading', () => false)
    const sessionStatus = useState<'idle' | 'loading' | 'authenticated' | 'guest'>('auth:sessionStatus', () => 'idle')
    const sessionExpired = useState<boolean>('auth:sessionExpired', () => false)

    const isSessionKnown = computed(() =>
        sessionStatus.value === 'authenticated' || sessionStatus.value === 'guest'
    )

    const isAdmin = computed(() => user.value?.role === 'admin')
    const isPending = computed(() => user.value?.role === 'pending')
    const isBlocked = computed(() => user.value?.role === 'blocked')
    const isApproved = computed(() => user.value?.role === 'user' || user.value?.role === 'admin')

    const pendingKey = 'turoyo-verb-glossary:auth-returning'

    const signIn = async (redirectTo?: string) => {
        loading.value = true
        try {
            if (typeof window !== 'undefined') {
                window.sessionStorage.setItem(pendingKey, '1')
            }
            sessionStatus.value = 'loading'
            await client.signIn.social({
                provider: 'google',
                callbackURL: safeRedirectTarget(redirectTo),
            })
        }
        catch (error) {
            console.error('Sign in error:', error)
            if (typeof window !== 'undefined') {
                window.sessionStorage.removeItem(pendingKey)
            }
        }
        finally {
            loading.value = false
        }
    }

    const expireSession = () => {
        if (sessionStatus.value === 'authenticated' || user.value) {
            sessionExpired.value = true
        }
        user.value = null
        sessionStatus.value = 'guest'
    }

    const checkSession = async () => {
        if (sessionStatus.value === 'authenticated' && user.value) {
            return
        }

        sessionStatus.value = 'loading'

        try {
            const response = await $fetch<IAuthUser | null>('/api/user/me')
            user.value = response
            sessionStatus.value = response ? 'authenticated' : 'guest'
            if (response) sessionExpired.value = false
        }
        catch (error) {
            console.error('Session check error:', error)
            user.value = null
            sessionStatus.value = 'guest'
        }
        finally {
            if (typeof window !== 'undefined') {
                window.sessionStorage.removeItem(pendingKey)
            }
        }
    }

    // Re-check the session quietly when returning to an open tab; ignore transient network errors.
    const revalidateSession = async () => {
        if (revalidating) return revalidating
        revalidating = (async () => {
            try {
                const response = await $fetch<IAuthUser | null>('/api/user/me')
                user.value = response
                sessionStatus.value = response ? 'authenticated' : 'guest'
                if (response) sessionExpired.value = false
            }
            catch (error) {
                const status = (error as { statusCode?: number
                    response?: { status?: number } }).statusCode
                    ?? (error as { response?: { status?: number } }).response?.status
                if (status === 401) expireSession()
            }
            finally {
                revalidating = null
            }
        })()
        return revalidating
    }

    const signOut = async () => {
        try {
            await client.signOut()
            user.value = null
            sessionStatus.value = 'guest'
            sessionExpired.value = false
            if (typeof window !== 'undefined') {
                window.sessionStorage.removeItem(pendingKey)
            }
        }
        catch (error) {
            console.error('Sign out error:', error)
        }
    }

    return {
        user,
        loading,
        sessionStatus,
        sessionExpired,
        isSessionKnown,
        isAdmin,
        isPending,
        isBlocked,
        isApproved,
        signIn,
        signOut,
        checkSession,
        expireSession,
        revalidateSession,
    }
}
