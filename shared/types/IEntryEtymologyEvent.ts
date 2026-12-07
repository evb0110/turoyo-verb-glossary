export interface IEntryEtymologyEvent {
    id: string
    entryId: string
    userId: string | null
    userName: string
    text: string | null
    comment: string | null
    previousEtymologyId: string | null
    undoneEtymologyId: string | null
    clearedEtymologyId: string | null
    createdAt: string
}
