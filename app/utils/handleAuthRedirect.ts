import { determineRedirect } from '~/config/determineRedirect'
import { buildRedirectContext } from '~/utils/buildRedirectContext'
import { loginRedirectUrl } from '~/utils/loginRedirectUrl'
import { safeNavigate } from '~/utils/safeNavigate'

export async function handleAuthRedirect(
    currentPath: string,
    sessionStatus: 'idle' | 'loading' | 'authenticated' | 'guest',
    userRole?: string,
    fullPath?: string,
    expired = false
): Promise<void> {
    const context = buildRedirectContext(currentPath, sessionStatus, userRole)
    const target = determineRedirect(context)

    if (target) {
        const destination = target === '/login'
            ? loginRedirectUrl(fullPath || currentPath, expired)
            : target
        await safeNavigate(destination, currentPath)
    }
}
