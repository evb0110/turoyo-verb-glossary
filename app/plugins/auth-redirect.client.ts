import { handleAuthRedirect } from '~/utils/handleAuthRedirect'

const REVALIDATE_AFTER_MS = 5 * 60 * 1000
let fetchWrapped = false

function isSameOriginApi(request: unknown): boolean {
    const url = typeof request === 'string'
        ? request
        : request instanceof Request
            ? request.url
            : ''
    if (!url) return false
    if (url.startsWith('/api/')) return true
    try {
        const parsed = new URL(url, window.location.origin)
        return parsed.origin === window.location.origin && parsed.pathname.startsWith('/api/')
    }
    catch {
        return false
    }
}

export default defineNuxtPlugin(() => {
    const {
        sessionStatus,
        sessionExpired,
        user,
        expireSession,
        revalidateSession,
    } = useAuth()
    const router = useRouter()
    let lastVerifiedAt = Date.now()

    if (!fetchWrapped) {
        fetchWrapped = true
        globalThis.$fetch = globalThis.$fetch.create({
            onResponse({
                request,
                response,
            }) {
                if (response.ok && isSameOriginApi(request)) {
                    lastVerifiedAt = Date.now()
                }
            },
            onResponseError({
                request,
                response,
            }) {
                if (response.status !== 401 || !isSameOriginApi(request)) return
                expireSession()
                const route = router.currentRoute.value
                void handleAuthRedirect(route.path, 'guest', undefined, route.fullPath, sessionExpired.value)
            },
        })
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return
        if (sessionStatus.value !== 'authenticated') return
        if (Date.now() - lastVerifiedAt < REVALIDATE_AFTER_MS) return
        void revalidateSession()
    })

    watch(
        [sessionStatus, user, () => router.currentRoute.value.path],
        async ([status, currentUser, currentPath]) => {
            if (status === 'idle' || status === 'loading') {
                return
            }

            await handleAuthRedirect(
                currentPath,
                status,
                currentUser?.role,
                router.currentRoute.value.fullPath,
                sessionExpired.value
            )
        },
        { immediate: false }
    )
})
