import { getEntryEtymologyHistory } from '~~/server/repositories/etymologies/getEntryEtymologyHistory'
import { requireApproved } from '~~/server/services/auth/requireApproved'

export default defineEventHandler(async (event) => {
    await requireApproved(event)
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    const id = (getRouterParam(event, 'id', { decode: true }) || '').normalize('NFC')
    if (!id) throw createError({
        statusCode: 400,
        message: 'Entry ID is required.',
    })
    return getEntryEtymologyHistory(id)
})
