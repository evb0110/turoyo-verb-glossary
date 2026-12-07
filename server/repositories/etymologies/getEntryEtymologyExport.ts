import { getEntryEtymologies } from '~~/server/repositories/etymologies/getEntryEtymologies'
import { getEntries } from '~~/server/repositories/glossary/getEntries'
import { getEntryIndex } from '~~/server/repositories/glossary/getEntryIndex'
import { getNewRootProposals } from '~~/server/repositories/glossary/getNewRootProposals'
import type { IEntryEtymologyExport } from '#shared/types/IEntryEtymologyExport'

export async function getEntryEtymologyExport(): Promise<IEntryEtymologyExport[]> {
    const [etymologies, index, newRoots] = await Promise.all([
        getEntryEtymologies(),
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
    const entries = new Map((await getEntries(etymologies.map(item => item.entryId)))
        .map(entry => [entry.id, entry]))
    return etymologies.map(item => ({
        entryId: item.entryId,
        verb: roots.get(item.entryId) || item.entryId,
        currentHead: entries.get(item.entryId)?.head || '',
        etymology: item.text,
        comment: item.comment,
        author: item.userName,
        authorId: item.userId,
        date: item.createdAt,
        revisionId: item.id,
    }))
}
