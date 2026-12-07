import { clearEntryEtymology } from '~~/server/repositories/etymologies/clearEntryEtymology'
import { getEntryEtymology } from '~~/server/repositories/etymologies/getEntryEtymology'
import { undoEntryEtymology } from '~~/server/repositories/etymologies/undoEntryEtymology'
import { logUserActivity } from '~~/server/services/activity/logUserActivity'
import { requireApproved } from '~~/server/services/auth/requireApproved'

export default defineEventHandler(async (event) => {
    const user = await requireApproved(event)
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    const id = (getRouterParam(event, 'id', { decode: true }) || '').normalize('NFC')
    const body = await readBody<{
        etymologyId?: unknown
        mode?: unknown
        comment?: unknown
    }>(event)
    if (!id || !body || typeof body.etymologyId !== 'string' || !body.etymologyId) {
        throw createError({
            statusCode: 400,
            message: 'Missing etymology ID.',
        })
    }
    const mode = body.mode === 'clear' ? 'clear' : body.mode === undefined || body.mode === 'undo' ? 'undo' : null
    if (!mode) throw createError({
        statusCode: 400,
        message: 'Choose undo or clear.',
    })
    if (body.comment !== undefined && body.comment !== null && typeof body.comment !== 'string') {
        throw createError({
            statusCode: 400,
            message: 'Comment must be text.',
        })
    }
    const comment = typeof body.comment === 'string' ? body.comment.normalize('NFC').trim() : ''
    if (comment.length > 5000) throw createError({
        statusCode: 400,
        message: 'Comment is too long (maximum 5000).',
    })
    const removed = mode === 'clear'
        ? await clearEntryEtymology(body.etymologyId, id, user.id, user.name, comment || null)
        : await undoEntryEtymology(body.etymologyId, id, user.id)
    const current = await getEntryEtymology(id)
    if (!removed) throw createError({
        statusCode: 409,
        message: mode === 'clear'
            ? 'The etymology changed meanwhile. Review the latest wording before removing it.'
            : 'Only your latest etymology can be undone.',
        data: { current },
    })
    await logUserActivity(event, {
        eventType: 'view_verb',
        query: id,
        metadata: {
            action: mode === 'clear' ? 'entry_etymology_clear' : 'entry_etymology_undo',
            etymologyId: removed,
        },
    })
    return {
        removed,
        current,
    }
})
