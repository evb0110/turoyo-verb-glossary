<template>
    <div>
        <div class="page-head">
            <h1>Glossary</h1>
            <span class="small muted">{{ countLabel }}</span>
            <span class="glossary-export small">
                <label for="glossary-part" class="sr-only">Part of the glossary to download</label>
                <select id="glossary-part" v-model="part">
                    <option value="">
                        Whole glossary
                    </option>
                    <optgroup label="Volumes">
                        <option v-for="volume in volumes" :key="volume.value" :value="volume.value">
                            {{ volume.label }}
                        </option>
                    </optgroup>
                    <optgroup label="Letters">
                        <option v-for="letter in letters" :key="letter" :value="`letter=${encodeURIComponent(letter)}`">
                            Letter {{ letter }}
                        </option>
                    </optgroup>
                </select>
                <DocumentDownload :href="`/api/glossary/export/glossary${part ? `?${part}` : ''}`"/>
            </span>
        </div>
        <div class="controls">
            <SearchExplorer v-model="query" v-model:roots-only="rootsOnly" v-model:regex="regex"/>
            <label class="etymology-filter small">
                <span class="muted">Etymology</span>
                <select v-model="etymologyFilter">
                    <option value="">
                        All roots
                    </option>
                    <option value="missing">
                        Needs etymology
                    </option>
                    <option value="uncertain">
                        Uncertain in glossary
                    </option>
                    <option value="added">
                        Added on site
                    </option>
                </select>
            </label>
        </div>
        <p v-if="showUndecidedError" class="error" role="alert">
            The Undecided counts could not be loaded, so that column is empty.
            <button type="button" class="btn-link" @click="refreshUndecided()">
                Try again
            </button>
        </p>
        <p v-if="showRootsError" class="error" role="alert">
            The glossary could not be loaded.
            <button type="button" class="btn-link" @click="refreshRoots()">
                Try again
            </button>
        </p>
        <p v-else-if="filter.error" class="error" role="alert">
            {{ filter.error }}
        </p>
        <p v-else-if="!error && filtering && !shown.length" class="empty">
            {{ query.trim() && rootsOnly
                ? "No roots match. Try fewer letters, or clear Roots only to search everything."
                : "No roots match this etymology filter." }}
        </p>
        <template v-if="showTable">
            <nav class="letters serif" aria-label="Jump to a letter">
                <a
                    v-for="[letter] in groups"
                    :key="letter"
                    :href="`#${encodeURIComponent(`letter-${letter}`)}`"
                >{{ letter }}</a>
            </nav>
            <table class="roots">
                <thead>
                    <tr>
                        <th scope="col" class="root">
                            Root
                        </th>
                        <th scope="col" class="stems">
                            Stems and forms
                        </th>
                        <th scope="col">
                            First meaning
                        </th>
                        <th scope="col" class="num examples">
                            Examples
                        </th>
                        <th scope="col" class="num suggestions">
                            Suggestions
                        </th>
                        <th scope="col" class="num open">
                            Undecided
                        </th>
                    </tr>
                </thead>
                <tbody v-for="[letter, items] in groups" :id="`letter-${letter}`" :key="letter">
                    <tr class="letter-row">
                        <th colspan="6" scope="colgroup" class="serif">
                            {{ letter }}
                        </th>
                    </tr>
                    <tr
                        v-for="root in items"
                        :key="root.id"
                        class="root-row"
                        @click="openRow($event, root)"
                        @auxclick="openRow($event, root)"
                    >
                        <td class="root serif">
                            <NuxtLink :to="entryHref(root.id)">
                                <span v-text="root.root"></span>
                            </NuxtLink>
                        </td>
                        <td v-overflow-title class="stems">
                            {{ stemsLabel(root) }}
                        </td>
                        <td v-overflow-title class="gloss">
                            <span v-if="root.proposed" class="new">Suggested new verb.</span>
                            {{ root.glossPreview }}
                        </td>
                        <td class="num examples">
                            {{ root.exampleCount || "" }}
                        </td>
                        <td class="num suggestions">
                            {{ root.proposalCount || "" }}
                        </td>
                        <td class="num open">
                            {{ undecided(root) || "" }}
                        </td>
                    </tr>
                </tbody>
            </table>
        </template>
    </div>
</template>

<script setup lang="ts">
import { rootMatcher } from '~/utils/rootMatcher'
import type { IRootIndexRow } from '#shared/types/IRootIndexRow'
import { entryHref } from '#shared/utils/entryHref'
import { rootLetter } from '#shared/utils/rootLetter'
import { volumeLabel } from '#shared/utils/volumeLabel'

const route = useRoute()
const router = useRouter()
const query = ref(String(route.query.q || ''))
const rootsOnly = ref(route.query.roots === '1')
const regex = ref(route.query.regex === '1')
const validEtymologyFilters = new Set(['', 'missing', 'uncertain', 'added'])
function readEtymologyFilter(raw: unknown) {
    const value = String(raw || '')
    return validEtymologyFilters.has(value) ? value : ''
}
const etymologyFilter = ref(readEtymologyFilter(route.query.etymology))
// The search, Roots only, Regular expression and Etymology filter live in the address, so Back returns to them.
watch([query, rootsOnly, regex, etymologyFilter], ([q, roots, pattern, etymology]) => router.replace({
    query: {
        ...(q ? { q } : {}),
        ...(roots ? { roots: '1' } : {}),
        ...(pattern ? { regex: '1' } : {}),
        ...(etymology ? { etymology } : {}),
    },
}))
watch(() => route.query, (value) => {
    query.value = String(value.q || '')
    rootsOnly.value = value.roots === '1'
    regex.value = value.regex === '1'
    etymologyFilter.value = readEtymologyFilter(value.etymology)
})
const {
    load: loadEtymologies,
    etymology: entryEtymology,
} = useEntryEtymologies()
// Counted on the server, which ignores decisions on suggestions no longer in the data.
const [
    {
        data,
        error,
        refresh: refreshRoots,
    },
    {
        data: undecidedByEntry,
        error: undecidedError,
        refresh: refreshUndecided,
    },
] = await Promise.all([
    useFetch('/api/glossary/roots'),
    useFetch('/api/glossary/proposals/undecided'),
    loadEtymologies(),
])
const roots = computed(() => data.value || [])
const showRootsError = computed(() => !!error.value && error.value.statusCode !== 401)
const showUndecidedError = computed(() =>
    !error.value && !!undecidedError.value && undecidedError.value.statusCode !== 401
)
function undecided(root: IRootIndexRow) {
    return undecidedByEntry.value?.[root.id] || 0
}
function stemsLabel(root: IRootIndexRow) {
    return root.stems.map(stem => `${stem.stem} ${stem.forms}`.trim()).join(' · ')
}
// The whole row opens the entry, as the root's link does; the link stays the keyboard and screen reader target.
// Clicks on links and the end of a text selection are left alone, so forms can still be copied.
function openRow(event: MouseEvent, root: IRootIndexRow) {
    if ((event.target as Element).closest('a') || getSelection()?.toString()) return
    if (event.type === 'auxclick' && event.button !== 1) return
    const href = entryHref(root.id)
    if (event.button === 1 || event.metaKey || event.ctrlKey) window.open(href, '_blank', 'noopener')
    else navigateTo(href)
}
// Downloads: the whole glossary, one of the team's Word volumes or one letter, without suggestions.
const part = ref('')
const volumes = computed(() => [...new Set(roots.value.filter(root => !root.proposed).map(root => root.volume))]
    .map(volume => ({
        value: `volume=${/^\d+/u.exec(volume)?.[0] || ''}`,
        label: volumeLabel(volume),
    })))
const letters = computed(() => [...new Set(roots.value.filter(root => !root.proposed)
    .map(root => rootLetter(root.root)))])
// Roots only and the Etymology filter narrow this list in place instead of showing full-text search results.
const rootQueryActive = computed(() => rootsOnly.value && !!query.value.trim())
const filtering = computed(() => rootQueryActive.value || (!query.value.trim() && !!etymologyFilter.value))
const filter = computed(() => {
    if (!rootQueryActive.value) return {
        matches: null,
        error: '',
    }
    try {
        return {
            matches: rootMatcher(query.value, regex.value),
            error: '',
        }
    }
    catch {
        return {
            matches: null,
            error: 'This is not a valid regular expression.',
        }
    }
})
function matchesEtymologyFilter(root: IRootIndexRow) {
    if (!etymologyFilter.value) return true
    const hasEditorial = !!entryEtymology(root.id)
    if (etymologyFilter.value === 'missing') return root.etymologyStatus === 'missing' && !hasEditorial
    if (etymologyFilter.value === 'uncertain') return root.etymologyStatus === 'uncertain'
    if (etymologyFilter.value === 'added') return hasEditorial
    return true
}
const shown = computed(() => {
    const matches = filter.value.matches
    if (filter.value.error) return []
    return roots.value.filter(root => matchesEtymologyFilter(root) && (!matches || matches(root.root)))
})
const showTable = computed(() =>
    !error.value && ((!query.value.trim() && (!etymologyFilter.value || !!shown.value.length))
        || (rootsOnly.value && !!shown.value.length))
)
const countLabel = computed(() => {
    if (error.value) return ''
    const total = roots.value.length.toLocaleString('en')
    return filtering.value ? `${shown.value.length.toLocaleString('en')} of ${total} roots` : `${total} roots`
})
const groups = computed(() => {
    const map = new Map<string, IRootIndexRow[]>()
    for (const root of shown.value) {
        const letter = rootLetter(root.root)
        map.set(letter, [...(map.get(letter) || []), root])
    }
    return [...map.entries()]
})
useHead({ title: 'Glossary' })
</script>

<style scoped>
.glossary-export {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.6rem;
  margin-left: auto;
}
.glossary-export select {
  padding: 0.1rem 0.4rem;
}
.controls {
  display: grid;
  gap: 0.4rem;
}
.etymology-filter {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  justify-self: start;
}
.etymology-filter select {
  padding: 0.15rem 0.45rem;
}
.letters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.1rem 0.75rem;
  margin: 0.75rem 0;
  font-size: 1.125rem;
}
.letters a {
  text-decoration: none;
}
.letters a:hover {
  text-decoration: underline;
}
.roots {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 0.9375rem;
}
.roots th,
.roots td {
  overflow: hidden;
  padding: 0.12rem 0.75rem 0.12rem 0;
  border-bottom: 1px solid var(--rule);
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: baseline;
}
.roots thead th {
  color: var(--muted);
  font-size: 0.8125rem;
  font-weight: 600;
}
.roots .num {
  text-align: right;
}
.letter-row th {
  padding-top: 0.75rem;
  border-bottom: 2px solid var(--ink);
  font-size: 1.25rem;
  font-weight: 700;
}
.root {
  width: 8rem;
}
td.root {
  font-size: 1.0625rem;
}
td.root a {
  text-decoration: none;
}
td.root a:hover,
.root-row:hover td.root a {
  text-decoration: underline;
}
.stems {
  width: 24%;
}
td.stems {
  font-family: var(--font-serif);
  font-style: italic;
  font-size: 1rem;
}
.examples,
.suggestions,
.open {
  width: 6.5rem;
}
td.suggestions {
  color: var(--muted);
}
td.open {
  font-weight: 600;
}
.new {
  color: var(--addition);
  font-weight: 600;
}
.root-row {
  cursor: pointer;
}
.root-row:hover {
  background: var(--bg-soft);
}
@media (max-width: 760px) {
  /* Zero width rather than display: none, which would misalign the fixed layout's letter rows. */
  .roots .stems,
  .roots .examples,
  .roots .suggestions {
    width: 0;
    padding: 0;
    visibility: hidden;
  }
  .root {
    width: 5.5rem;
  }
  .open {
    width: 5.75rem;
  }
}
</style>
