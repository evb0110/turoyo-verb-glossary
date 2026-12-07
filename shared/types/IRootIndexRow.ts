import type { IEntryIndex } from '#shared/types/IEntryIndex'
import type { TEtymologyStatus } from '#shared/types/TEtymologyStatus'

export interface IRootIndexRow extends IEntryIndex {
    proposalCount: number
    etymologyStatus: TEtymologyStatus
}
