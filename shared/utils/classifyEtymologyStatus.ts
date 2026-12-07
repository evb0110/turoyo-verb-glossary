import type { IEntry } from '#shared/types/IEntry'
import type { TEtymologyStatus } from '#shared/types/TEtymologyStatus'
import { stripRootPrefix } from '#shared/utils/stripRootPrefix'

const DONOR_SIGNAL = new RegExp([
    '<\\s*\\S',
    '|>\\s*Turk\\.',
    '|\\b(?:cf\\.|compare|Arab\\.|Arb\\.|Arabic|MEA|Syr\\.|Syriac|Cl\\s*Syr|ClSyr|JBA|DJBA|JPA',
    '|Kurd\\.?|Kurdish|Kurm\\.|Turk\\.?|Turkish|Pers\\.|Anat\\.|Kinderib|Khawetna|Barwar|NENA|MSA',
    '|denom\\.?|Denominal|onomatop|Wehr|DMWA|SL\\s+\\d|BK\\s+\\d|Lane\\s+\\d|Chyet|Tezel|Jastrow',
    '|Barth[eé]lemy|Barthelemy|Sokoloff|Maclean|Costaz|Audo|KFD|DKF|FKD|KED',
    '|RW\\s+\\d|VW\\s+[I12\\d]|Маг\\s+\\d|Ku\\s+\\d)\\b',
].join(''), 'iu')

// Classify whether a glossary entry's static head already carries an etymology.
export function classifyEtymologyStatus(entry: IEntry | null): TEtymologyStatus {
    if (!entry) return 'missing'
    const rest = stripRootPrefix(entry.head, entry.root).replace(/^[:;.,\s]+|[:;.,\s]+$/gu, '')
    if (entry.stems.length === 0
        && (entry.crossRefs.length > 0 || /^(?:→|\(?(?:see|sieh)\b)/iu.test(rest))
        && !DONOR_SIGNAL.test(rest)) {
        return 'cross-ref'
    }
    if (!rest) return 'missing'
    if (/\bunknown\b|etymology\s*\?+|^\(etymology\)$/iu.test(rest)) return 'missing'
    if (!DONOR_SIGNAL.test(rest)) return 'missing'
    if (/\buncertain\b|\(\?+\)|\?\?+/iu.test(rest)) return 'uncertain'
    return 'present'
}
