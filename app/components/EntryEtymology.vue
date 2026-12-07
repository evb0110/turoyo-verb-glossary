<template>
    <div class="etymology">
        <div
            v-if="current && !editing"
            class="saved"
            :class="isAmendment ? 'amendment' : 'addition'"
        >
            <p class="wording serif">
                {{ current.text }}
            </p>
            <p v-if="current.comment" class="small comment">
                Comment from {{ current.userName }}: {{ current.comment }}
            </p>
            <div class="meta small muted">
                <span>
                    {{ isAmendment ? "Revised etymology" : "Etymology" }} by {{ current.userName }},
                    <time :datetime="current.createdAt">{{ formatReviewDate(current.createdAt) }}</time>
                </span>
                <button
                    type="button"
                    class="btn-link"
                    :disabled="busy"
                    @click="openEdit"
                >
                    Edit
                </button>
                <button
                    v-if="canUndo"
                    type="button"
                    class="btn-link"
                    :disabled="busy"
                    @click="undoCurrent"
                >
                    Undo
                </button>
                <button
                    type="button"
                    class="btn-link"
                    :disabled="busy"
                    @click="startClearing"
                >
                    Remove
                </button>
                <button
                    type="button"
                    class="btn-link"
                    @click="historyOpen = !historyOpen"
                >
                    {{ historyOpen ? "Hide history" : "History" }}
                </button>
            </div>
            <div v-if="clearing" class="clear-form">
                <label :for="`etymology-clear-${entryId}`" class="small">
                    Optional reason for removing this etymology
                </label>
                <input
                    :id="`etymology-clear-${entryId}`"
                    v-model="clearReason"
                    type="text"
                    maxlength="5000"
                    placeholder="Optional note"
                />
                <div class="actions">
                    <button
                        type="button"
                        class="btn btn-danger"
                        :disabled="busy"
                        @click="confirmClear"
                    >
                        Remove etymology
                    </button>
                    <button
                        type="button"
                        class="btn"
                        :disabled="busy"
                        @click="clearing = false"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>

        <div v-if="!current && !editing" class="trigger small">
            <button
                type="button"
                class="btn-link"
                :disabled="busy"
                @click="openNew"
            >
                {{ isAmendment ? "Amend etymology" : "+ Add etymology" }}
            </button>
            <button
                type="button"
                class="btn-link muted"
                @click="historyOpen = !historyOpen"
            >
                {{ historyOpen ? "Hide history" : "History" }}
            </button>
        </div>

        <form v-if="editing" class="editor" @submit.prevent="submit(false)">
            <div v-if="conflict && current" class="conflict-preview">
                <p class="small">
                    <strong>Latest saved by {{ current.userName }}, {{ formatReviewDate(current.createdAt) }}:</strong>
                </p>
                <p class="wording serif">
                    {{ current.text }}
                </p>
            </div>
            <p class="small muted">
                Etymology after the root heading, e.g. <code>(&lt; Arab. bdʔ cf. Wehr 69: beginnen;)</code>.
                The original glossary heading is kept intact.
            </p>
            <div class="chips small" aria-label="Insert scholarly notation">
                <button
                    v-for="chip in prefixChips"
                    :key="chip"
                    type="button"
                    class="chip"
                    @click="insertSnippet(chip)"
                >
                    {{ chip.trim() }}
                </button>
                <span class="chip-sep" aria-hidden="true">·</span>
                <button
                    v-for="char in charChips"
                    :key="char"
                    type="button"
                    class="chip serif"
                    @click="insertSnippet(char)"
                >
                    {{ char }}
                </button>
            </div>
            <label :for="`etymology-text-${entryId}`" class="sr-only">Etymology</label>
            <textarea
                :id="`etymology-text-${entryId}`"
                ref="textArea"
                v-model="draft"
                class="serif"
                rows="3"
                maxlength="10000"
                placeholder="(< Arab. … cf. Wehr …)"
            ></textarea>
            <div v-if="commentOpen" class="comment-box">
                <label :for="`etymology-comment-${entryId}`" class="small">
                    Comment, saved with your edit
                </label>
                <textarea
                    :id="`etymology-comment-${entryId}`"
                    v-model="comment"
                    rows="2"
                    maxlength="5000"
                ></textarea>
            </div>
            <div class="actions">
                <button
                    type="submit"
                    class="btn btn-primary"
                    :disabled="busy || !canSave"
                >
                    {{ busy ? "Saving…" : "Save etymology" }}
                </button>
                <button
                    v-if="conflict"
                    type="button"
                    class="btn"
                    :disabled="busy || !draft.trim()"
                    @click="submit(true)"
                >
                    Replace current etymology
                </button>
                <button
                    type="button"
                    class="btn"
                    :disabled="busy"
                    @click="cancelEdit"
                >
                    Cancel
                </button>
                <button
                    type="button"
                    class="btn-link small"
                    @click="commentOpen = !commentOpen"
                >
                    {{ commentOpen ? "Hide comment" : "Add comment" }}
                </button>
            </div>
        </form>

        <p v-if="actionError" role="alert" class="error small">
            {{ actionError }}
        </p>

        <EntryEtymologyHistory
            v-if="historyOpen"
            :entry-id="entryId"
            :revision-key="historyKey"
        />
    </div>
</template>

<script setup lang="ts">
import type { IEntry } from '#shared/types/IEntry'
import { classifyEtymologyStatus } from '#shared/utils/classifyEtymologyStatus'
import { formatReviewDate } from '#shared/utils/formatReviewDate'
import { stripRootPrefix } from '#shared/utils/stripRootPrefix'

const props = defineProps<{
    entryId: string
    entry: IEntry | null
}>()

const prefixChips = ['< Arab. ', '< MEA ', '< Kurd. ', '< Turk. ', 'cf. SL ', 'cf. Wehr ']
const charChips = ['ʔ', 'ʕ', 'ḥ', 'ṣ', 'ṭ', 'ḏ', 'ṯ', 'ġ', 'ǧ', 'š', 'ə']

const { user } = useAuth()
const {
    etymology,
    pending,
    save,
    remove,
} = useEntryEtymologies()

const current = computed(() => etymology(props.entryId))
const status = computed(() => classifyEtymologyStatus(props.entry))
const isAmendment = computed(() => status.value === 'present' || status.value === 'uncertain')
const headRemainder = computed(() => (props.entry ? stripRootPrefix(props.entry.head, props.entry.root) : ''))
const busy = computed(() => pending.value.includes(props.entryId))
const canUndo = computed(() => !!current.value && current.value.userId === user.value?.id)

const editing = ref(false)
const clearing = ref(false)
const commentOpen = ref(false)
const historyOpen = ref(false)
const historyBump = ref(0)
const draft = ref('')
const comment = ref('')
const clearReason = ref('')
const expectedId = ref<string | null>(null)
const initialBaseline = ref('')
const conflict = ref(false)
const actionError = ref('')
const textArea = ref<HTMLTextAreaElement | null>(null)

const historyKey = computed(() => `${current.value?.id || 'none'}:${historyBump.value}`)

const canSave = computed(() => {
    const trimmed = draft.value.trim()
    if (!trimmed) return false
    if (!current.value && isAmendment.value && trimmed === initialBaseline.value && !comment.value.trim()) {
        return false
    }
    return true
})

watch(() => props.entryId, () => {
    editing.value = false
    clearing.value = false
    commentOpen.value = false
    historyOpen.value = false
    conflict.value = false
    actionError.value = ''
    draft.value = ''
    comment.value = ''
    clearReason.value = ''
})

function focusEditor() {
    nextTick(() => textArea.value?.focus())
}

function openNew() {
    const prefill = isAmendment.value ? headRemainder.value : ''
    draft.value = prefill
    initialBaseline.value = prefill.trim()
    comment.value = ''
    commentOpen.value = false
    expectedId.value = null
    conflict.value = false
    actionError.value = ''
    clearing.value = false
    editing.value = true
    focusEditor()
}

function openEdit() {
    if (!current.value) return
    draft.value = current.value.text
    initialBaseline.value = current.value.text.trim()
    comment.value = current.value.comment || ''
    commentOpen.value = !!current.value.comment
    expectedId.value = current.value.id
    conflict.value = false
    actionError.value = ''
    clearing.value = false
    editing.value = true
    focusEditor()
}

function cancelEdit() {
    editing.value = false
    conflict.value = false
    actionError.value = ''
}

function startClearing() {
    clearReason.value = ''
    actionError.value = ''
    clearing.value = true
}

function insertSnippet(snippet: string) {
    const el = textArea.value
    if (!el) {
        draft.value += snippet
        return
    }
    const start = el.selectionStart ?? draft.value.length
    const end = el.selectionEnd ?? start
    draft.value = draft.value.slice(0, start) + snippet + draft.value.slice(end)
    nextTick(() => {
        el.focus()
        const pos = start + snippet.length
        el.setSelectionRange(pos, pos)
    })
}

async function submit(force: boolean) {
    if (!draft.value.trim()) return
    actionError.value = ''
    const result = await save(props.entryId, draft.value, comment.value, expectedId.value, force)
    if (result.ok) {
        editing.value = false
        conflict.value = false
        historyBump.value += 1
        return
    }
    if (result.conflict) {
        conflict.value = true
        expectedId.value = result.current?.id || null
        actionError.value = `${result.message} Your draft is kept below; review the updated version or replace it.`
        return
    }
    actionError.value = result.message || 'The etymology could not be saved. Please try again.'
}

async function undoCurrent() {
    if (!current.value) return
    actionError.value = ''
    const result = await remove(props.entryId, current.value.id, 'undo')
    if (result.ok) {
        clearing.value = false
        historyBump.value += 1
        return
    }
    actionError.value = result.message || 'The etymology could not be undone.'
}

async function confirmClear() {
    if (!current.value) return
    actionError.value = ''
    const result = await remove(props.entryId, current.value.id, 'clear', clearReason.value)
    if (result.ok) {
        clearing.value = false
        clearReason.value = ''
        historyBump.value += 1
        return
    }
    actionError.value = result.message || 'The etymology could not be removed.'
}
</script>

<style scoped>
.etymology {
  margin-top: 0.35rem;
  max-width: 60rem;
}
.saved {
  padding: 0.35rem 0.65rem;
  border-left: 3px solid var(--addition);
  background: var(--bg-soft);
}
.saved.amendment {
  border-left-color: var(--correction);
}
.wording {
  font-size: 1.0625rem;
  white-space: pre-line;
}
.comment {
  margin-top: 0.2rem;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.2rem 0.75rem;
  margin-top: 0.25rem;
}
.trigger {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem 0.85rem;
}
.editor {
  display: grid;
  gap: 0.4rem;
  padding: 0.5rem 0.65rem;
  border: 1px solid var(--rule);
  border-radius: 4px;
  background: var(--bg-soft);
}
.editor textarea {
  width: 100%;
  background: var(--bg);
}
.conflict-preview {
  padding: 0.35rem 0.55rem;
  border-left: 3px solid var(--correction);
  background: var(--bg);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
}
.chip {
  padding: 0.1rem 0.4rem;
  border: 1px solid var(--rule-strong);
  border-radius: 3px;
  background: var(--bg);
  color: var(--ink);
  cursor: pointer;
  line-height: 1.3;
}
.chip:hover {
  border-color: var(--accent);
  color: var(--accent);
}
.chip-sep {
  color: var(--muted);
  padding: 0 0.1rem;
}
.comment-box {
  display: grid;
  gap: 0.2rem;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem 0.75rem;
}
.clear-form {
  display: grid;
  gap: 0.35rem;
  margin-top: 0.45rem;
  padding-top: 0.45rem;
  border-top: 1px solid var(--rule);
}
.clear-form input {
  max-width: 32rem;
  background: var(--bg);
}
.btn-danger {
  border-color: var(--deletion);
  color: var(--deletion);
}
.error {
  margin-top: 0.35rem;
}
</style>
