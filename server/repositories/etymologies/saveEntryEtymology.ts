import { randomUUID } from 'node:crypto'
import { getTableColumns, sql } from 'drizzle-orm'
import { getDatabase } from '~~/server/db'
import { entryEtymology } from '~~/server/db/schema'
import { devEtymologies } from '~~/server/repositories/etymologies/devEtymologies'
import type { IEntryEtymology } from '#shared/types/IEntryEtymology'

interface ISaveEntryEtymologyInput {
    entryId: string
    userId: string
    userName: string
    text: string
    comment: string | null
    expectedId: string | null
    force: boolean
}

export async function saveEntryEtymology(input: ISaveEntryEtymologyInput): Promise<IEntryEtymology | null> {
    const id = randomUUID()
    if (import.meta.dev && process.env.NUXT_DEV_AUTH_BYPASS === '1') {
        const prior = devEtymologies.current.get(input.entryId) || null
        if (!input.force && (prior?.id || null) !== input.expectedId) return null
        const saved: IEntryEtymology = {
            id,
            entryId: input.entryId,
            userId: input.userId,
            userName: input.userName,
            text: input.text,
            comment: input.comment,
            createdAt: new Date().toISOString(),
        }
        devEtymologies.events.unshift({
            ...saved,
            previousEtymologyId: prior?.id || null,
            undoneEtymologyId: null,
            clearedEtymologyId: null,
        })
        devEtymologies.current.set(input.entryId, saved)
        return saved
    }
    // Wrap columns as SQL expressions because the FROM item is a set-returning function.
    // Keep Drizzle's column decoders, including timestamptz -> Date.
    const fields = Object.fromEntries(Object.entries(getTableColumns(entryEtymology))
        .map(([key, column]) => [key, sql`${column}`.mapWith(column)]))
    const rows = await getDatabase().select(fields).from(sql`
        public.save_entry_etymology(${id}, ${input.entryId}, ${input.userId}, ${input.userName},
            ${input.text}, ${input.comment}, ${input.expectedId}, ${input.force}) AS entry_etymology
    `)
    const saved = rows[0] as typeof entryEtymology.$inferSelect | undefined
    if (!saved) return null
    return {
        ...saved,
        createdAt: saved.createdAt.toISOString(),
    }
}
