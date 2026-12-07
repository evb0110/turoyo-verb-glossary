import { getEntryEtymologies } from '~~/server/repositories/etymologies/getEntryEtymologies'
import { getEntryIndex } from '~~/server/repositories/glossary/getEntryIndex'
import { getNewRootProposals } from '~~/server/repositories/glossary/getNewRootProposals'
import { getSearchIndex } from '~~/server/repositories/glossary/getSearchIndex'
import { logUserActivity } from '~~/server/services/activity/logUserActivity'
import { searchGlossary } from '~~/server/services/glossary/searchGlossary'
import type { ISearchDocument } from '#shared/types/ISearchDocument'
import { entryHref } from '#shared/utils/entryHref'
import { normalizeTuroyo } from '#shared/utils/normalizeTuroyo'

export default defineEventHandler(async (event) => {
    const query = getQuery(event)
    const q = String(query.q || '').trim()
    if (!q) return {
        results: [],
        counts: {},
        total: 0,
    }
    try {
        const [documents, etymologies] = await Promise.all([
            getSearchIndex(),
            getEntryEtymologies(),
        ])
        let searchable = documents
        if (etymologies.length) {
            const [index, newRoots] = await Promise.all([
                getEntryIndex(),
                getNewRootProposals(),
            ])
            const roots = new Map<string, string>([
                ...newRoots.map(proposal => [
                    proposal.entryId,
                    String(proposal.data.root || proposal.entryId.replaceAll('-', ' ')),
                ] as const),
                ...index.map(row => [row.id, row.root] as const),
            ])
            const overlay: ISearchDocument[] = etymologies.map(item => ({
                id: `${item.entryId}:etymology`,
                type: 'root',
                title: `${roots.get(item.entryId) || item.entryId} · Editorial etymology`,
                text: item.text,
                normalized: normalizeTuroyo(item.text),
                to: entryHref(item.entryId),
            }))
            searchable = [...documents, ...overlay]
        }
        const result = searchGlossary(searchable, q, query.regex === 'true')
        await logUserActivity(event, {
            eventType: 'search_fulltext',
            query: q,
            resultCount: result.total,
            filters: { regex: query.regex === 'true' },
        })
        return result
    }
    catch (error) {
        throw createError({
            statusCode: 400,
            message: error instanceof Error ? error.message : 'Invalid expression.',
        })
    }
})
