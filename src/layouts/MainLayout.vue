<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useAuthStore } from '@/stores/auth'
import { useChatReportsStore } from '@/stores/chatReports'
import { useReportsStore } from '@/stores/reports'
import { useSubmissionsStore } from '@/stores/submissions'

const auth = useAuthStore()
const router = useRouter()

const drawer = ref(true)

const reports = useReportsStore()
const chatReports = useChatReportsStore()
const route = useRoute()
const submissions = useSubmissionsStore()
// Нові скарги й пости з'являються в лічильниках при переході між сторінками
watch(
  () => route.path,
  () => {
    reports.refresh()
    chatReports.refresh()
    submissions.refresh()
  },
  { immediate: true },
)

const menu = [
  // exact: інакше порожній дочірній шлях '' вважається активним на будь-якій сторінці layout
  {
    title: 'Дашборд',
    icon: 'mdi-view-dashboard-outline',
    to: { name: 'dashboard' },
    exact: true,
  },
  { title: 'Sources', icon: 'mdi-database-outline', to: { name: 'sources' } },
  { title: 'QuietSpill', icon: 'mdi-tea-outline', to: { name: 'spilltea' } },
  { title: 'Від користувачів', icon: 'mdi-account-edit-outline', to: { name: 'submissions' } },
  { title: 'Черга', icon: 'mdi-calendar-clock-outline', to: { name: 'queue' } },
  { title: 'Скарги', icon: 'mdi-flag-outline', to: { name: 'reports' } },
  { title: 'Скарги на чати', icon: 'mdi-chat-alert-outline', to: { name: 'chat-reports' } },
  { title: 'Категорії', icon: 'mdi-shape-outline', to: { name: 'categories' } },
  { title: 'Користувачі', icon: 'mdi-account-multiple-outline', to: { name: 'users' } },
]

function logout() {
  auth.logout()
  router.replace({ name: 'login' })
}
</script>

<template>
  <v-navigation-drawer v-model="drawer">
    <v-list-item title="QuietSpill CRM" class="py-4" />
    <v-divider />
    <v-list nav>
      <v-list-item
        v-for="item in menu"
        :key="item.title"
        :to="item.to"
        :exact="item.exact"
        :prepend-icon="item.icon"
        :title="item.title"
      >
        <template v-if="item.to.name === 'reports' && reports.openTotal" #append>
          <v-badge color="error" :content="reports.openTotal" inline />
        </template>
        <template v-else-if="item.to.name === 'chat-reports' && chatReports.openTotal" #append>
          <v-badge color="error" :content="chatReports.openTotal" inline />
        </template>
        <template v-else-if="item.to.name === 'submissions' && submissions.pendingTotal" #append>
          <v-badge color="warning" :content="submissions.pendingTotal" inline />
        </template>
      </v-list-item>
    </v-list>
  </v-navigation-drawer>

  <v-app-bar flat border>
    <v-app-bar-nav-icon @click="drawer = !drawer" />
    <v-app-bar-title>{{ $route.meta.title }}</v-app-bar-title>
    <template #append>
      <span class="text-body-2 mr-4">{{ auth.user?.email }}</span>
      <v-btn icon="mdi-logout" title="Вийти" @click="logout" />
    </template>
  </v-app-bar>

  <v-main>
    <v-container fluid>
      <RouterView />
    </v-container>
  </v-main>
</template>
