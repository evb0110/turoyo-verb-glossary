import { getEntryEtymologies } from '~~/server/repositories/etymologies/getEntryEtymologies'
import { getEntries } from '~~/server/repositories/glossary/getEntries'
import { getEntryIndex } from '~~/server/repositories/glossary/getEntryIndex'
import { getEntryProposals } from '~~/server/repositories/glossary/getEntryProposals'
import { getNewRootProposals } from '~~/server/repositories/glossary/getNewRootProposals'
import { getProposalIndex } from '~~/server/repositories/glossary/getProposalIndex'
import { getProposalDecisionExport } from '~~/server/repositories/reviews/getProposalDecisionExport'
import { buildDecisionsDocument } from '~~/server/services/export/buildDecisionsDocument'
import { buildRootIndex } from '~~/server/services/glossary/buildRootIndex'
import { exportContext } from '~~/server/utils/exportContext'
import { readExportFormat } from '~~/server/utils/readExportFormat'
import { sendDocument } from '~~/server/utils/sendDocument'

// Every current team decision and editorial etymology for the editors, for applying to the Word glossary.
// Open to every approved user; leaves out the reviewer IDs that admin CSV/JSON downloads carry.
// The decisions and etymologies themselves are the revision.
export default defineEventHandler(async (event) => {
    const format = readExportFormat(event)
    const [rows, etymologies] = await Promise.all([
        getProposalDecisionExport(),
        getEntryEtymologies(),
    ])
    return sendDocument(event, format, {
        key: 'decisions',
        revision: JSON.stringify([rows, etymologies]),
        build: async () => {
            const entryIds = [...new Set([
                ...rows.map(row => row.entryId),
                ...etymologies.map(item => item.entryId),
            ])]
            const proposals = new Map((await Promise.all(entryIds.map(id => getEntryProposals(id))))
                .flat().map(proposal => [proposal.id, proposal]))
            const roots = buildRootIndex(await getEntryIndex(), await getProposalIndex(), await getNewRootProposals())
            return buildDecisionsDocument({
                rows,
                etymologies,
                order: roots.map(root => root.id),
                rootLabels: new Map(roots.map(root => [root.id, root.root])),
                entries: new Map((await getEntries(entryIds)).map(entry => [entry.id, entry])),
                proposals,
                context: exportContext(event),
            })
        },
    })
})
