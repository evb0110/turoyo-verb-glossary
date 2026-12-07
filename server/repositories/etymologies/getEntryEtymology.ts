import { eq } from 'drizzle-orm'
import { getDatabase } from '~~/server/db'
import { entryEtymology } from '~~/server/db/schema'
import { devEtymologies } from '~~/server/repositories/etymologies/devEtymologies'
import type { IEntryEtymology } from '#shared/types/IEntryEtymology'

export async function getEntryEtymology(entryId: string): Promise<IEntryEtymology | null> {
    if (import.meta.dev && process.env.NUXT_DEV_AUTH_BYPASS === '1') {
        return devEtymologies.current.get(entryId) || null
    }
    const rows = await getDatabase().select().from(entryEtymology)
        .where(eq(entryEtymology.entryId, entryId)).limit(1)
    const row = rows[0]
    if (!row) return null
    return {
        ...row,
        createdAt: row.createdAt.toISOString(),
    }
}
