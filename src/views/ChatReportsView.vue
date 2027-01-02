<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import {
  chatReportsApi,
  type ChatReport,
  type ChatReportAction,
  type ChatReportsPage,
} from '@/api/chatReports'
import type { ReportReason, ReportStatus } from '@/api/reports'
import { useListQuery, useQueryParam } from '@/composables/useListQuery'
import { useChatReportsStore } from '@/stores/chatReports'
import { formatDateTime } from '@/utils/date'

const LIMIT = 20

const store = useChatReportsStore()
const { page } = useListQuery()
const statusParam = useQueryParam('status')
/** Без параметра — нерозглянуті */
const status = computed<ReportStatus>({
  get: () => (statusParam.value as ReportStatus | null) ?? 'open',
  set: (value) => (statusParam.value = value === 'open' ? null : value),
})

const data = ref<ChatReportsPage | null>(null)
const loading = ref(false)
const error = ref('')
/** Скарга, по якій зараз виконується дія */
const busyId = ref<number | null>(null)
/** Скарга, для якої відкрито підтвердження заборони */
const toBan = ref<ChatReport | null>(null)

const reasonLabels: Record<ReportReason, string> = {
  spam: 'Спам або реклама',
  bully: 'Образи або булінг',
  doxx: 'Розкриває особу чи випитує персональні дані',
  hate: 'Мова ворожнечі',
  violence: 'Насильство або погрози',
  sexual: 'Сексуальні повідомлення',
  selfharm: 'Самоушкодження або суїцид',
  fake: 'Неправда',
  other: 'Інше',
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    data.value = await chatReportsApi.list({ status: status.value, page: page.value, limit: LIMIT })
    store.openTotal = data.value.openTotal
    // Після розгляду остання сторінка могла спорожніти
    if (!data.value.items.length && page.value > 1) page.value -= 1
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не вдалося завантажити скарги'
  } finally {
    loading.value = false
  }
}

async function resolve(report: ChatReport, action: ChatReportAction) {
  toBan.value = null
  busyId.value = report.id
  try {
    await chatReportsApi.resolve(report.id, action)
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
    <v-btn value="resolved">Заборонено</v-btn>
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
          {{
            report.reportedUserId === null
              ? 'Акаунт видалено'
              : `Порушник #${report.reportedUserId}`
          }}
        </v-chip>
        <v-chip v-if="report.reportsAgainstUser > 1" size="small" color="warning" variant="tonal">
          Скарг на нього: {{ report.reportsAgainstUser }}
        </v-chip>
        <v-chip v-if="report.banned" size="small" color="error" variant="flat"
          >Чати заборонено</v-chip
        >
        <span class="text-caption text-medium-emphasis">{{
          formatDateTime(report.createdAt)
        }}</span>
      </div>
    </v-card-item>

    <v-card-text>
      <div
        v-for="(message, i) in report.messages"
        :key="i"
        class="d-flex flex-column mb-2"
        :class="message.fromReported ? 'align-start' : 'align-end'"
      >
        <span class="text-caption text-medium-emphasis">
          {{ message.fromReported ? 'Порушник' : 'Скаржник' }} ·
          {{ formatDateTime(message.createdAt) }}
        </span>
        <v-sheet
          rounded="lg"
          class="note px-3 py-2"
          :color="message.fromReported ? 'error' : 'surface-variant'"
          >{{ message.text }}</v-sheet
        >
      </div>
      <div v-if="report.details" class="mt-3 text-body-2 text-medium-emphasis">
        Пояснення: {{ report.details }}
      </div>
    </v-card-text>

    <v-card-actions class="flex-wrap">
      <v-spacer />
      <span v-if="report.resolvedAt" class="text-caption text-medium-emphasis mr-2">
        Розглянуто {{ formatDateTime(report.resolvedAt) }}
      </span>
      <v-btn
        v-if="report.banned"
        :loading="busyId === report.id"
        :disabled="busyId !== null"
        @click="resolve(report, 'unban')"
      >
        Повернути чати
      </v-btn>
      <template v-if="report.status === 'open'">
        <v-btn :disabled="busyId !== null" @click="resolve(report, 'dismiss')">Відхилити</v-btn>
        <v-btn
          v-if="report.reportedUserId !== null && !report.banned"
          color="error"
          variant="tonal"
          :loading="busyId === report.id"
          :disabled="busyId !== null"
          @click="toBan = report"
        >
          Заборонити чати
        </v-btn>
      </template>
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

  <v-dialog :model-value="!!toBan" max-width="440" @update:model-value="toBan = null">
    <v-card v-if="toBan">
      <v-card-title>Заборонити чати?</v-card-title>
      <v-card-text>
        Користувач #{{ toBan.reportedUserId }} не зможе писати в чатах, а всі його відкриті чати
        завершаться. Інші можливості акаунта лишаться. Чати можна повернути.
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn @click="toBan = null">Скасувати</v-btn>
        <v-btn color="error" variant="flat" @click="resolve(toBan, 'ban')">Заборонити</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.note {
  white-space: pre-wrap;
  max-width: 80%;
}
</style>
