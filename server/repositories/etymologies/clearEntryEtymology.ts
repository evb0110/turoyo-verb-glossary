import { randomUUID } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { getDatabase } from '~~/server/db'
import { devEtymologies } from '~~/server/repositories/etymologies/devEtymologies'

export async function clearEntryEtymology(
    expectedId: string,
    entryId: string,
    userId: string,
    userName: string,
    comment: string | null
): Promise<string | null> {
    if (import.meta.dev && process.env.NUXT_DEV_AUTH_BYPASS === '1') {
        const latest = devEtymologies.current.get(entryId)
        if (!latest || latest.id !== expectedId) return null
        devEtymologies.events.unshift({
            id: randomUUID(),
            entryId,
            userId,
            userName,
            text: null,
            comment,
            previousEtymologyId: latest.id,
            undoneEtymologyId: null,
            clearedEtymologyId: latest.id,
            createdAt: new Date().toISOString(),
        })
        devEtymologies.current.delete(entryId)
        return expectedId
    }
    const result = await getDatabase().execute(sql`
        SELECT public.clear_entry_etymology(
            ${randomUUID()}, ${expectedId}, ${entryId}, ${userId}, ${userName}, ${comment}
        ) AS cleared
    `)
    return result.rows[0]?.cleared === true ? expectedId : null
}
