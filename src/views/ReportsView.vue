<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import {
  reportsApi,
  type Report,
  type ReportAction,
  type ReportReason,
  type ReportsPage,
  type ReportStatus,
} from '@/api/reports'
import { useListQuery, useQueryParam } from '@/composables/useListQuery'
import { useReportsStore } from '@/stores/reports'
import { formatDateTime } from '@/utils/date'

const LIMIT = 20

const store = useReportsStore()
const { page } = useListQuery()
const statusParam = useQueryParam('status')
/** Без параметра — нерозглянуті */
const status = computed<ReportStatus>({
  get: () => (statusParam.value as ReportStatus | null) ?? 'open',
  set: (value) => (statusParam.value = value === 'open' ? null : value),
})

const data = ref<ReportsPage | null>(null)
const loading = ref(false)
const error = ref('')
/** Скарга, по якій зараз виконується дія */
const busyId = ref<number | null>(null)
/** Скарга, для якої відкрито підтвердження видалення */
const toRemove = ref<Report | null>(null)

const reasonLabels: Record<ReportReason, string> = {
  spam: 'Спам або реклама',
  bully: 'Образи або булінг',
  doxx: 'Розкриває особу чи персональні дані',
  hate: 'Мова ворожнечі',
  violence: 'Насильство або погрози',
  sexual: 'Сексуальний вміст без позначки 18+',
  selfharm: 'Самоушкодження або суїцид',
  fake: 'Неправда',
  other: 'Інше',
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    data.value = await reportsApi.list({ status: status.value, page: page.value, limit: LIMIT })
    store.openTotal = data.value.openTotal
    // Після розгляду остання сторінка могла спорожніти
    if (!data.value.items.length && page.value > 1) page.value -= 1
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не вдалося завантажити скарги'
  } finally {
    loading.value = false
  }
}

async function resolve(report: Report, action: ReportAction) {
  toRemove.value = null
  busyId.value = report.id
  try {
    await reportsApi.resolve(report.id, action)
    await load()
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не вдалося обробити скаргу'
  } finally {
    busyId.value = null
  }
}

watch(() => [page.value, status.value], load, { immediate: true })
</script>

<template>
  <v-btn-toggle
    v-model="status"
    mandatory
    density="comfortable"
    variant="outlined"
    divided
    class="mb-4"
  >
    <v-btn value="open">Нові{{ store.openTotal ? ` · ${store.openTotal}` : '' }}</v-btn>
    <v-btn value="resolved">Прибрано</v-btn>
    <v-btn value="dismissed">Відхилено</v-btn>
  </v-btn-toggle>

  <v-alert v-if="error" type="error" variant="tonal" class="mb-4" :text="error" />

  <v-progress-linear v-if="loading" indeterminate class="mb-4" />

  <v-alert v-if="data && !data.items.length" type="info" variant="tonal" text="Скарг немає" />

  <v-card v-for="report in data?.items" :key="report.id" border flat class="mb-4">
    <v-card-item>
      <div class="d-flex flex-wrap align-center ga-2">
        <v-chip size="small" color="error" variant="tonal" prepend-icon="mdi-flag-outline">
          {{ reasonLabels[report.reason] }}
        </v-chip>
        <v-chip size="small" variant="outlined">
          {{ report.targetType === 'post' ? 'Пост' : 'Коментар' }}
        </v-chip>
        <v-chip v-if="report.inThreads" size="small" color="warning" variant="tonal"
          >Є в Threads</v-chip
        >
        <span class="text-caption text-medium-emphasis">{{
          formatDateTime(report.createdAt)
        }}</span>
      </div>
    </v-card-item>

    <v-card-text>
      <div class="note">{{ report.targetText }}</div>
      <div v-if="report.details" class="mt-3 text-body-2 text-medium-emphasis">
        Пояснення: {{ report.details }}
      </div>
    </v-card-text>

    <v-card-actions class="flex-wrap">
      <v-btn
        :to="{ name: 'spilltea-post', params: { id: report.postId } }"
        prepend-icon="mdi-open-in-app"
      >
        Пост #{{ report.postId }}
      </v-btn>
      <v-spacer />
      <template v-if="report.status === 'open'">
        <v-btn :disabled="busyId !== null" @click="resolve(report, 'dismiss')">Відхилити</v-btn>
        <v-btn
          color="error"
          variant="tonal"
          :loading="busyId === report.id"
          :disabled="busyId !== null"
          @click="toRemove = report"
        >
          {{ report.targetType === 'post' ? 'Зняти з сайту' : 'Видалити коментар' }}
        </v-btn>
      </template>
      <span v-else-if="report.resolvedAt" class="text-caption text-medium-emphasis mr-2">
        Розглянуто {{ formatDateTime(report.resolvedAt) }}
      </span>
    </v-card-actions>
  </v-card>

  <v-pagination
    v-if="data && data.totalPages > 1"
    v-model="page"
    :length="data.totalPages"
    :total-visible="7"
    :disabled="loading"
    class="mt-4"
  />

  <v-dialog :model-value="!!toRemove" max-width="440" @update:model-value="toRemove = null">
    <v-card v-if="toRemove">
      <v-card-title>
        {{ toRemove.targetType === 'post' ? 'Зняти пост із сайту?' : 'Видалити коментар?' }}
      </v-card-title>
      <v-card-text>
        <template v-if="toRemove.targetType === 'post'">
          Пост залишиться в CRM, його можна опублікувати знову. Заплановану публікацію в Threads
          буде скасовано.
          <v-alert
            v-if="toRemove.inThreads"
            type="warning"
            variant="tonal"
            density="compact"
            class="mt-3"
          >
            Уже опублікований у Threads пост видаліть вручну в застосунку Threads.
          </v-alert>
        </template>
        <template v-else>Коментар і відповіді на нього буде видалено назавжди.</template>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn @click="toRemove = null">Скасувати</v-btn>
        <v-btn color="error" variant="flat" @click="resolve(toRemove, 'remove')">
          {{ toRemove.targetType === 'post' ? 'Зняти' : 'Видалити' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.note {
  white-space: pre-wrap;
}
</style>
