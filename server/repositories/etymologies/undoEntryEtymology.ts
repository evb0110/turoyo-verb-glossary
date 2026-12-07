import { randomUUID } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { getDatabase } from '~~/server/db'
import { devEtymologies } from '~~/server/repositories/etymologies/devEtymologies'

export async function undoEntryEtymology(
    etymologyId: string,
    entryId: string,
    userId: string
): Promise<string | null> {
    if (import.meta.dev && process.env.NUXT_DEV_AUTH_BYPASS === '1') {
        const latest = devEtymologies.current.get(entryId)
        if (!latest || latest.id !== etymologyId || latest.userId !== userId) return null
        const event = devEtymologies.events.find(item => item.id === etymologyId)
        const previous = devEtymologies.events.find(item => item.id === event?.previousEtymologyId)
        devEtymologies.events.unshift({
            id: randomUUID(),
            entryId,
            userId,
            userName: latest.userName,
            text: null,
            comment: null,
            previousEtymologyId: previous?.id || null,
            undoneEtymologyId: etymologyId,
            clearedEtymologyId: null,
            createdAt: new Date().toISOString(),
        })
        if (previous?.text) {
            devEtymologies.current.set(entryId, {
                id: previous.id,
                entryId: previous.entryId,
                userId: previous.userId,
                userName: previous.userName,
                text: previous.text,
                comment: previous.comment,
                createdAt: previous.createdAt,
            })
        }
        else {
            devEtymologies.current.delete(entryId)
        }
        return etymologyId
    }
    const result = await getDatabase().execute(sql`
        SELECT public.undo_entry_etymology(${randomUUID()}, ${etymologyId}, ${entryId}, ${userId}) AS undone
    `)
    return result.rows[0]?.undone === true ? etymologyId : null
}
