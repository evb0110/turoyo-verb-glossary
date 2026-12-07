import { getCurrentUser } from '~~/server/repositories/auth/getCurrentUser'
import { checkAdminRole } from '~~/server/services/checkAdminRole'
import type { H3Event } from 'h3'

export async function requireAdmin(event: H3Event) {
    const currentUser = await getCurrentUser(event)

    if (!currentUser) {
        throw createError({
            statusCode: 401,
            statusMessage: 'Unauthorized',
        })
    }

    const authResult = checkAdminRole(currentUser)

    if (!authResult.ok) {
        throw createError({
            statusCode: authResult.error === 'not_found' ? 404 : 403,
            statusMessage: authResult.error === 'not_found'
                ? 'User not found'
                : 'Forbidden: Admin access required',
        })
    }

    return authResult.data
}
