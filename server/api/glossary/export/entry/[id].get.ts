import { getEntryEtymology } from '~~/server/repositories/etymologies/getEntryEtymology'
import { getEntry } from '~~/server/repositories/glossary/getEntry'
import { getEntryProposals } from '~~/server/repositories/glossary/getEntryProposals'
import { getProposalReviews } from '~~/server/repositories/reviews/getProposalReviews'
import { buildEntryDocument } from '~~/server/services/export/buildEntryDocument'
import { exportContext } from '~~/server/utils/exportContext'
import { readExportFormat } from '~~/server/utils/readExportFormat'
import { sendDocument } from '~~/server/utils/sendDocument'

// One entry; ?suggestions=1 adds its machine suggestions, team decisions and editorial etymology.
export default defineEventHandler(async (event) => {
    const format = readExportFormat(event)
    const id = (getRouterParam(event, 'id', { decode: true }) || '').normalize('NFC')
    const withSuggestions = getQuery(event).suggestions === '1'
    const entry = await getEntry(id)
    const proposals = await getEntryProposals(id)
    if (!entry && !proposals.some(proposal => proposal.kind === 'new-root'))
        throw createError({
            statusCode: 404,
            message: 'Entry not found.',
        })
    const ids = new Set(proposals.map(proposal => proposal.id))
    const [reviews, etymology] = withSuggestions
        ? await Promise.all([
                getProposalReviews().then(list => new Map(list.filter(review => ids.has(review.proposalId))
                    .map(review => [review.proposalId, review]))),
                getEntryEtymology(id),
            ])
        : [new Map(), null]
    return sendDocument(event, format, {
        key: `entry:${id}:${withSuggestions ? 'suggestions' : ''}`,
        // Suggestions carry the team's decisions and editorial etymology.
        revision: withSuggestions ? JSON.stringify([[...reviews.values()], etymology]) : '',
        build: async () => buildEntryDocument({
            id,
            entry,
            proposals: withSuggestions ? proposals : null,
            reviews,
            etymology,
            context: exportContext(event),
        }),
    })
})
