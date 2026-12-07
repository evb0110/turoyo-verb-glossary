import { cachedAsset } from '~~/server/repositories/glossary/cachedAsset'
import { getEntries } from '~~/server/repositories/glossary/getEntries'
import { getEntryIndex } from '~~/server/repositories/glossary/getEntryIndex'
import type { TEtymologyStatus } from '#shared/types/TEtymologyStatus'
import { classifyEtymologyStatus } from '#shared/utils/classifyEtymologyStatus'

export const getEntryEtymologyStatuses = cachedAsset(async (): Promise<Record<string, TEtymologyStatus>> => {
    const index = await getEntryIndex()
    const entries = await getEntries(index.map(row => row.id))
    return Object.fromEntries(entries.map(entry => [entry.id, classifyEtymologyStatus(entry)]))
})
