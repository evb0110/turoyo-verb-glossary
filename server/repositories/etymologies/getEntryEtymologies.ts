import { desc } from 'drizzle-orm'
import { getDatabase } from '~~/server/db'
import { entryEtymology } from '~~/server/db/schema'
import { devEtymologies } from '~~/server/repositories/etymologies/devEtymologies'
import type { IEntryEtymology } from '#shared/types/IEntryEtymology'

export async function getEntryEtymologies(): Promise<IEntryEtymology[]> {
    if (import.meta.dev && process.env.NUXT_DEV_AUTH_BYPASS === '1') return [...devEtymologies.current.values()]
    const rows = await getDatabase().select().from(entryEtymology)
        .orderBy(desc(entryEtymology.createdAt), desc(entryEtymology.id))
    return rows.map(row => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
    }))
}
