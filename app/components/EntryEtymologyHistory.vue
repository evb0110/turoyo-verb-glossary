<template>
    <div class="history small">
        <p v-if="error" role="alert" class="error">
            {{ error }}
        </p>
        <p v-else-if="loading && !events.length" role="status">
            Loading the etymology history…
        </p>
        <p v-else-if="!loading && !events.length" class="muted">
            No edits yet.
        </p>
        <template v-else-if="events.length">
            <p><strong>Etymology history:</strong></p>
            <ol>
                <li v-for="item in events" :key="item.id">
                    <strong>{{ label(item) }}</strong> · {{ item.userName }} ·
                    <time :datetime="item.createdAt">{{ formatReviewDate(item.createdAt) }}</time>
                    <span v-if="item.text" class="wording serif">{{ item.text }}</span>
                    <span v-if="item.comment" class="comment">Comment: {{ item.comment }}</span>
                </li>
            </ol>
            <p v-if="events.length === 100" class="muted">
                Showing the most recent 100 events.
            </p>
        </template>
    </div>
</template>

<script setup lang="ts">
import type { IEntryEtymologyEvent } from '#shared/types/IEntryEtymologyEvent'
import { formatReviewDate } from '#shared/utils/formatReviewDate'

const props = defineProps<{
    entryId: string
    revisionKey?: string
}>()
const events = ref<IEntryEtymologyEvent[]>([])
const loading = ref(false)
const error = ref('')

function label(item: IEntryEtymologyEvent) {
    if (item.undoneEtymologyId) return 'Undone'
    if (item.clearedEtymologyId) return 'Removed'
    return item.previousEtymologyId ? 'Edited' : 'Added'
}

async function load() {
    loading.value = true
    error.value = ''
    try {
        events.value = await $fetch<IEntryEtymologyEvent[]>(
            `/api/glossary/etymologies/${encodeURIComponent(props.entryId)}`
        )
    }
    catch {
        error.value = 'The etymology history could not be loaded. Reload the page to try again.'
    }
    finally {
        loading.value = false
    }
}

onMounted(load)
watch(() => [props.entryId, props.revisionKey], load)
</script>

<style scoped>
.history {
  margin-top: 0.45rem;
}
ol {
  display: grid;
  gap: 0.2rem;
  margin: 0.2rem 0 0;
  padding: 0;
  list-style: none;
}
.wording,
.comment {
  display: block;
  padding-left: 1rem;
}
.wording {
  white-space: pre-line;
}
</style>
