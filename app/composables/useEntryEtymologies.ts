import type { IEntryEtymology } from '#shared/types/IEntryEtymology'

// The read in progress per app, shared by pages that load at the same time.
const reading = new WeakMap<object, Promise<void>>()

interface ISaveResult {
    ok: boolean
    saved?: IEntryEtymology
    conflict?: boolean
    current?: IEntryEtymology | null
    message?: string
}

// Current editorial etymologies keyed by entryId, mirroring useProposalReviews.
export function useEntryEtymologies() {
    const etymologies = useState<Record<string, IEntryEtymology>>('entry-etymologies', () => ({}))
    const loaded = useState('entry-etymologies-loaded', () => false)
    const error = useState('entry-etymologies-error', () => '')
    const pending = useState<string[]>('entry-etymologies-pending', () => [])
    const changes = useState('entry-etymologies-changes', () => 0)
    const changedAt = useState<Record<string, number>>('entry-etymologies-changed-at', () => ({}))
    const request = useRequestFetch()
    const nuxtApp = useNuxtApp()

    function index(rows: IEntryEtymology[]) {
        return Object.fromEntries(rows.map(row => [row.entryId, row]))
    }

    function changed(entryId: string) {
        changes.value += 1
        changedAt.value[entryId] = changes.value
    }

    function setEtymology(entryId: string, row: IEntryEtymology | null | undefined) {
        if (row) etymologies.value[entryId] = row
        else Reflect.deleteProperty(etymologies.value, entryId)
    }

    function load() {
        if (loaded.value && nuxtApp.isHydrating) return Promise.resolve()
        const running = reading.get(nuxtApp)
        if (running) return loaded.value ? Promise.resolve() : running
        const startedAt = changes.value
        const read = (async () => {
            try {
                const rows = index(await request<IEntryEtymology[]>('/api/glossary/etymologies'))
                for (const [entryId, at] of Object.entries(changedAt.value)) {
                    if (at <= startedAt) continue
                    const local = etymologies.value[entryId]
                    if (local) rows[entryId] = local
                    else Reflect.deleteProperty(rows, entryId)
                }
                etymologies.value = rows
                loaded.value = true
                if (changes.value === startedAt) error.value = ''
            }
            catch {
                if (!loaded.value) error.value = 'Editorial etymologies could not be loaded.'
            }
            finally {
                reading.delete(nuxtApp)
            }
        })()
        reading.set(nuxtApp, read)
        return loaded.value ? Promise.resolve() : read
    }

    function etymology(entryId: string): IEntryEtymology | null {
        return etymologies.value[entryId] || null
    }

    async function save(
        entryId: string,
        text: string,
        comment = '',
        expectedId: string | null = null,
        force = false
    ): Promise<ISaveResult> {
        if (pending.value.includes(entryId)) return { ok: false }
        pending.value.push(entryId)
        try {
            const saved = await $fetch<IEntryEtymology>(
                `/api/glossary/entries/${encodeURIComponent(entryId)}/etymology`,
                {
                    method: 'POST',
                    body: {
                        text,
                        comment,
                        expectedId,
                        force,
                    },
                }
            )
            changed(entryId)
            setEtymology(entryId, saved)
            return {
                ok: true,
                saved,
            }
        }
        catch (cause) {
            const err = cause as {
                statusCode?: number
                data?: {
                    message?: string
                    data?: { current?: IEntryEtymology | null }
                }
            }
            if (err.statusCode === 409) {
                const current = err.data?.data?.current ?? null
                changed(entryId)
                setEtymology(entryId, current)
                return {
                    ok: false,
                    conflict: true,
                    current,
                    message: err.data?.message || 'Another editor saved an etymology meanwhile.',
                }
            }
            return {
                ok: false,
                message: err.data?.message || 'The etymology could not be saved. Please try again.',
            }
        }
        finally {
            pending.value = pending.value.filter(id => id !== entryId)
        }
    }

    async function remove(
        entryId: string,
        etymologyId: string,
        mode: 'undo' | 'clear',
        comment = ''
    ): Promise<ISaveResult> {
        if (pending.value.includes(entryId)) return { ok: false }
        pending.value.push(entryId)
        try {
            const result = await $fetch<{
                removed: string
                current: IEntryEtymology | null
            }>(`/api/glossary/entries/${encodeURIComponent(entryId)}/etymology`, {
                method: 'DELETE',
                body: {
                    etymologyId,
                    mode,
                    comment,
                },
            })
            changed(entryId)
            setEtymology(entryId, result.current)
            return {
                ok: true,
                current: result.current,
            }
        }
        catch (cause) {
            const err = cause as {
                statusCode?: number
                data?: {
                    message?: string
                    data?: { current?: IEntryEtymology | null }
                }
            }
            if (err.statusCode === 409) {
                const current = err.data?.data?.current ?? null
                changed(entryId)
                setEtymology(entryId, current)
                return {
                    ok: false,
                    conflict: true,
                    current,
                    message: err.data?.message || 'The etymology was changed by another editor.',
                }
            }
            return {
                ok: false,
                message: err.data?.message || 'The etymology could not be updated. Please try again.',
            }
        }
        finally {
            pending.value = pending.value.filter(id => id !== entryId)
        }
    }

    return {
        etymologies,
        error,
        pending,
        load,
        etymology,
        save,
        remove,
    }
}
