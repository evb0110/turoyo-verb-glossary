import { desc, eq } from 'drizzle-orm'
import { getDatabase } from '~~/server/db'
import { entryEtymologyEvent } from '~~/server/db/schema'
import { devEtymologies } from '~~/server/repositories/etymologies/devEtymologies'
import type { IEntryEtymologyEvent } from '#shared/types/IEntryEtymologyEvent'

export async function getEntryEtymologyHistory(entryId: string): Promise<IEntryEtymologyEvent[]> {
    if (import.meta.dev && process.env.NUXT_DEV_AUTH_BYPASS === '1') {
        return devEtymologies.events.filter(item => item.entryId === entryId).slice(0, 100)
    }
    const rows = await getDatabase().select().from(entryEtymologyEvent)
        .where(eq(entryEtymologyEvent.entryId, entryId))
        .orderBy(desc(entryEtymologyEvent.createdAt), desc(entryEtymologyEvent.id)).limit(100)
    return rows.map(row => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
    }))
}
