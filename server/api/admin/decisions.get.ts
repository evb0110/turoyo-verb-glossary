import { getProposalDecisionExport } from '~~/server/repositories/reviews/getProposalDecisionExport'
import { requireApproved } from '~~/server/services/auth/requireApproved'
import { csvCell } from '~~/server/utils/csvCell'

export default defineEventHandler(async (event) => {
    const user = await requireApproved(event)
    if (user.role !== 'admin') throw createError({
        statusCode: 403,
        message: 'Admin access required.',
    })
    const format = getQuery(event).format || 'json'
    if (format !== 'csv' && format !== 'json')
        throw createError({
            statusCode: 400,
            message: 'Choose CSV or JSON.',
        })
    const decisions = await getProposalDecisionExport()
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    setResponseHeader(event, 'Content-Disposition', `attachment; filename="glossary-decisions.${format}"`)
    if (format === 'json') {
        setResponseHeader(event, 'Content-Type', 'application/json; charset=utf-8')
        return JSON.stringify(decisions, null, 2)
    }
    setResponseHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
    const columns = [
        'proposalId', 'verb', 'kind', 'citationTarget', 'machineText', 'editedText',
        'verdict', 'comment', 'reviewer', 'reviewerId', 'date',
    ] as const
    return '\uFEFF' + [columns.join(','), ...decisions.map(row => columns.map(key => csvCell(row[key])).join(','))]
        .join('\r\n') + '\r\n'
})
