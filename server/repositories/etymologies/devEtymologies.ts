import type { IEntryEtymology } from '#shared/types/IEntryEtymology'
import type { IEntryEtymologyEvent } from '#shared/types/IEntryEtymologyEvent'

// Only the explicitly enabled development auth bypass uses this process-local store.
export const devEtymologies = {
    current: new Map<string, IEntryEtymology>(),
    events: [] as IEntryEtymologyEvent[],
}
