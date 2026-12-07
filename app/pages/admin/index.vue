<template>
    <AdminPageShell description="Users · Manage access and permissions.">
        <section class="decision-export">
            <h2>Download review decisions &amp; etymologies</h2>
            <p>
                All current team decisions, edited wording and editorial etymologies, for applying to the Word
                glossary. The Word and PDF documents group them by letter, root and stem; CSV and JSON add reviewer IDs
                for processing.
            </p>
            <div class="export-links">
                <DocumentDownload href="/api/glossary/export/decisions" label="Document"/>
                <a href="/api/admin/decisions?format=csv" download>Decisions CSV</a>
                <a href="/api/admin/decisions?format=json" download>Decisions JSON</a>
                <a href="/api/admin/etymologies?format=csv" download>Etymologies CSV</a>
                <a href="/api/admin/etymologies?format=json" download>Etymologies JSON</a>
            </div>
        </section>
        <UCard class="mt-3">
            <div class="overflow-x-auto">
                <table class="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                    <thead>
                        <tr>
                            <th
                                class="px-3 py-1.5 text-left text-xs font-medium text-gray-500
                                    dark:text-gray-400 uppercase tracking-wider"
                            >
                                User
                            </th>
                            <th
                                class="px-3 py-1.5 text-left text-xs font-medium text-gray-500
                                    dark:text-gray-400 uppercase tracking-wider"
                            >
                                Email
                            </th>
                            <th
                                class="px-3 py-1.5 text-left text-xs font-medium text-gray-500
                                    dark:text-gray-400 uppercase tracking-wider"
                            >
                                Role
                            </th>
                            <th
                                class="px-3 py-1.5 text-left text-xs font-medium text-gray-500
                                    dark:text-gray-400 uppercase tracking-wider"
                            >
                                Joined
                            </th>
                            <th
                                class="px-3 py-1.5 text-right text-xs font-medium text-gray-500
                                    dark:text-gray-400 uppercase tracking-wider"
                            >
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
                        <tr
                            v-for="u in users"
                            :key="u.id"
                            class="hover:bg-gray-50 dark:hover:bg-gray-800/50"
                        >
                            <td class="px-3 py-1.5 whitespace-nowrap">
                                <div class="flex items-center">
                                    <UAvatar
                                        :src="u.image || ''"
                                        :alt="u.name"
                                        size="sm"
                                        class="mr-3"
                                    />
                                    <div
                                        class="text-sm font-medium text-gray-900 dark:text-white"
                                    >
                                        {{ u.name }}
                                        <span
                                            v-if="u.id === user?.id"
                                            class="ml-2 text-xs text-gray-500 dark:text-gray-400"
                                        >
                                            (You)
                                        </span>
                                    </div>
                                </div>
                            </td>
                            <td
                                class="px-3 py-1.5 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400"
                            >
                                {{ u.email }}
                            </td>
                            <td class="px-3 py-1.5 whitespace-nowrap">
                                <UBadge
                                    :color="getRoleBadgeColor(u.role)"
                                    variant="subtle"
                                >
                                    {{ u.role }}
                                </UBadge>
                            </td>
                            <td
                                class="px-3 py-1.5 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400"
                            >
                                {{ formatDateTime(u.createdAt) }}
                            </td>
                            <td
                                class="px-3 py-1.5 whitespace-nowrap text-right text-sm font-medium"
                            >
                                <div class="flex justify-end gap-2">
                                    <UButton
                                        v-if="u.role === 'pending'"
                                        size="xs"
                                        color="success"
                                        variant="outline"
                                        :loading="loading === u.id"
                                        @click="approveUser(u.id)"
                                    >
                                        Approve
                                    </UButton>
                                    <UButton
                                        v-if="u.role === 'user' && u.id !== user?.id"
                                        size="xs"
                                        color="error"
                                        variant="outline"
                                        :loading="loading === u.id"
                                        @click="blockUser(u.id)"
                                    >
                                        Block
                                    </UButton>
                                    <UButton
                                        v-if="u.role === 'blocked'"
                                        size="xs"
                                        color="success"
                                        variant="outline"
                                        :loading="loading === u.id"
                                        @click="unblockUser(u.id)"
                                    >
                                        Unblock
                                    </UButton>
                                    <span
                                        v-if="u.id === user?.id"
                                        class="text-xs text-gray-400 dark:text-gray-600 px-2 py-1"
                                    ></span>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </UCard>

        <div v-if="!users || users.length === 0" class="text-center py-6">
            <p class="text-gray-500 dark:text-gray-400">
                No users found
            </p>
        </div>
    </AdminPageShell>
</template>

<script setup lang="ts">
import { formatDateTime } from '~/utils/formatDateTime'

useHead({ title: 'Users' })

const { user } = useAuth()
const clientPathHeader = useClientPathHeader()

const {
    data: users,
    refresh: refreshUsers,
} = await useFetch('/api/admin/users', {
    watch: false,
    headers: clientPathHeader.value,
})

const loading = ref(null as string | null)
const toastStore = useToast()

const approveUser = async (userId: string) => {
    loading.value = userId
    try {
        await $fetch(`/api/admin/users/${userId}/activate`, {
            method: 'PATCH',
            headers: clientPathHeader.value,
        })
        await refreshUsers()
        toastStore.add({
            title: 'User approved',
            description: 'User has been approved successfully',
            color: 'success',
        })
    }
    catch (error) {
        console.error('Error approving user:', error)
        toastStore.add({
            title: 'Error',
            description: 'Failed to approve user',
            color: 'error',
        })
    }
    finally {
        loading.value = null
    }
}

const blockUser = async (userId: string) => {
    loading.value = userId
    try {
        await $fetch(`/api/admin/users/${userId}/block`, {
            method: 'PATCH',
            headers: clientPathHeader.value,
        })
        await refreshUsers()
        toastStore.add({
            title: 'User blocked',
            description: 'User has been blocked successfully',
            color: 'warning',
        })
    }
    catch (error) {
        console.error('Error blocking user:', error)
        toastStore.add({
            title: 'Error',
            description: 'Failed to block user',
            color: 'error',
        })
    }
    finally {
        loading.value = null
    }
}

const unblockUser = async (userId: string) => {
    loading.value = userId
    try {
        await $fetch(`/api/admin/users/${userId}/activate`, {
            method: 'PATCH',
            headers: clientPathHeader.value,
        })
        await refreshUsers()
        toastStore.add({
            title: 'User unblocked',
            description: 'User has been unblocked successfully',
            color: 'success',
        })
    }
    catch (error) {
        console.error('Error unblocking user:', error)
        toastStore.add({
            title: 'Error',
            description: 'Failed to unblock user',
            color: 'error',
        })
    }
    finally {
        loading.value = null
    }
}

const getRoleBadgeColor = (role: string) => {
    switch (role) {
        case 'admin':
            return 'primary'
        case 'user':
            return 'success'
        case 'pending':
            return 'warning'
        case 'blocked':
            return 'error'
        default:
            return 'neutral'
    }
}
</script>

<style scoped>
.decision-export {
  display: grid;
  gap: 0.3rem;
}
.export-links {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 1rem;
}
</style>
