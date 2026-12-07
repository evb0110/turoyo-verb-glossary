import { getEntryEtymology } from '~~/server/repositories/etymologies/getEntryEtymology'
import { saveEntryEtymology } from '~~/server/repositories/etymologies/saveEntryEtymology'
import { getEntry } from '~~/server/repositories/glossary/getEntry'
import { getEntryProposals } from '~~/server/repositories/glossary/getEntryProposals'
import { logUserActivity } from '~~/server/services/activity/logUserActivity'
import { requireApproved } from '~~/server/services/auth/requireApproved'

export default defineEventHandler(async (event) => {
    const user = await requireApproved(event)
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    const id = (getRouterParam(event, 'id', { decode: true }) || '').normalize('NFC')
    if (!id || id.length > 200) throw createError({
        statusCode: 400,
        message: 'Entry ID is required.',
    })
    const [entry, proposals] = await Promise.all([
        getEntry(id),
        getEntryProposals(id),
    ])
    if (!entry && !proposals.some(proposal => proposal.kind === 'new-root')) {
        throw createError({
            statusCode: 404,
            message: 'Entry not found.',
        })
    }
    const body = await readBody<{
        text?: unknown
        comment?: unknown
        expectedId?: unknown
        force?: unknown
    }>(event)
    if (!body || typeof body.text !== 'string') throw createError({
        statusCode: 400,
        message: 'Etymology wording is required.',
    })
    const text = body.text.normalize('NFC').trim()
    if (!text || text.length > 10000) throw createError({
        statusCode: 400,
        message: 'Etymology wording is required (maximum 10000 characters).',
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
    if (body.expectedId !== undefined && body.expectedId !== null && typeof body.expectedId !== 'string') {
        throw createError({
            statusCode: 400,
            message: 'Invalid revision reference.',
        })
    }
    if (body.force !== undefined && typeof body.force !== 'boolean') {
        throw createError({
            statusCode: 400,
            message: 'Force must be true or false.',
        })
    }
    const saved = await saveEntryEtymology({
        entryId: id,
        userId: user.id,
        userName: user.name,
        text,
        comment: comment || null,
        expectedId: typeof body.expectedId === 'string' && body.expectedId ? body.expectedId : null,
        force: body.force === true,
    })
    if (!saved) {
        const current = await getEntryEtymology(id)
        throw createError({
            statusCode: 409,
            message: 'Another editor saved an etymology meanwhile.',
            data: { current },
        })
    }
    await logUserActivity(event, {
        eventType: 'view_verb',
        query: id,
        metadata: {
            action: 'entry_etymology_save',
            etymologyId: saved.id,
        },
    })
    return saved
})
