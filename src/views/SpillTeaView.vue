<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'

import type { Paginated } from '@/api/http'
import type { PublicationChannel } from '@/api/publications'
import {
  spillteaApi,
  type Language,
  type SpillTeaCategory,
  type SpillTeaPost,
} from '@/api/spilltea'
import PostCard from '@/components/PostCard.vue'
import PublicationChips from '@/components/publications/PublicationChips.vue'
import PublishDialog from '@/components/publications/PublishDialog.vue'
import PublishSiteDialog from '@/components/publications/PublishSiteDialog.vue'
import { useListQuery, useQueryParam } from '@/composables/useListQuery'
import {
  categoryName,
  CRM_LANGUAGE,
  languageLabels,
  languageOrder,
  translationFor,
} from '@/utils/languages'
import { channelIcons } from '@/utils/publications'
import { useSubmissionsStore } from '@/stores/submissions'

/** true — вкладка «Від користувачів», інакше перекладені пости */
const props = withDefaults(defineProps<{ fromUsers?: boolean }>(), { fromUsers: false })

const LIMIT = 20

const { page, categoryId } = useListQuery()
const onSiteParam = useQueryParam('onSite')
const onThreadsParam = useQueryParam('onThreads')
const submissionParam = useQueryParam('status')
const submissions = useSubmissionsStore()

type Status = 'pending' | 'published' | 'rejected' | 'deleted'
/** Без параметра — на перевірці */
const status = computed<Status>({
  get: () => (submissionParam.value as Status | null) ?? 'pending',
  set: (value) => (submissionParam.value = value === 'pending' ? null : value),
})

const userQueries = {
  pending: { submission: 'pending' },
  published: { submission: 'all', onSite: true },
  rejected: { submission: 'rejected' },
  deleted: { submission: 'deleted' },
} as const

/** Пост, для якого відкрито підтвердження відхилення */
const toReject = ref<SpillTeaPost | null>(null)
const rejecting = ref(false)

async function reject() {
  if (!toReject.value) return
  rejecting.value = true
  try {
    await spillteaApi.reject(toReject.value.id)
    toReject.value = null
    await Promise.all([loadPosts(), submissions.refresh()])
  } catch (e) {
    toReject.value = null
    error.value = e instanceof Error ? e.message : 'Не вдалося відхилити пост'
  } finally {
    rejecting.value = false
  }
}

/** Після публікації пост виходить із черги перевірки */
async function published() {
  await Promise.all([loadPosts(), submissions.refresh()])
}

const categories = ref<SpillTeaCategory[]>([])
const data = ref<Paginated<SpillTeaPost> | null>(null)
const loading = ref(false)
const error = ref('')

const categoryItems = computed(() =>
  categories.value
    .map((c) => ({ title: categoryName(c)!, value: String(c.id) }))
    .sort((a, b) => a.title.localeCompare(b.title, 'uk')),
)

const siteItems = [
  { title: 'Ще не на сайті', value: 'false' },
  { title: 'На сайті', value: 'true' },
]

const threadsItems = [
  { title: 'Ще не в Threads', value: 'false' },
  { title: 'У Threads', value: 'true' },
]

const channels: PublicationChannel[] = ['site', 'threads']
const publishLabels: Record<PublicationChannel, string> = { site: 'На сайт', threads: 'В Threads' }

/** Канали, куди пост ще не додано; видалений автором не публікується */
const freeChannels = (post: SpillTeaPost) =>
  post.deletedAt ? [] : channels.filter((c) => !post.publications.some((p) => p.channel === c))

const languagesOf = (post: SpillTeaPost) =>
  languageOrder.filter((lang) => post.translations.some((t) => t.lang === lang))

/** Пост, для якого відкрито діалог публікації */
const publishing = ref<SpillTeaPost | null>(null)
const publishOpen = ref(false)
const siteOpen = ref(false)
function openSite(post: SpillTeaPost) {
  publishing.value = post
  siteOpen.value = true
}
function openThreads(post: SpillTeaPost) {
  publishing.value = post
  publishOpen.value = true
}

/** Обрана мова для кожного поста; за замовчуванням — мова CRM */
const selectedLang = reactive(new Map<number, Language>())
const langOf = (post: SpillTeaPost) => selectedLang.get(post.id) ?? CRM_LANGUAGE

async function loadPosts() {
  loading.value = true
  error.value = ''
  try {
    data.value = await spillteaApi.list({
      page: page.value,
      limit: LIMIT,
      categoryId: categoryId.value ? Number(categoryId.value) : undefined,
      ...(props.fromUsers
        ? userQueries[status.value]
        : {
            submission: 'none',
            onSite: onSiteParam.value ? onSiteParam.value === 'true' : undefined,
            onThreads: onThreadsParam.value ? onThreadsParam.value === 'true' : undefined,
          }),
    })
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не вдалося завантажити пости'
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  try {
    categories.value = await spillteaApi.categories()
  } catch {
    // фільтр просто буде порожнім
  }
})

watch(
  () => [
    props.fromUsers,
    page.value,
    categoryId.value,
    onSiteParam.value,
    onThreadsParam.value,
    submissionParam.value,
  ],
  loadPosts,
  { immediate: true },
)
</script>

<template>
  <v-btn-toggle
    v-if="fromUsers"
    v-model="status"
    mandatory
    color="primary"
    variant="outlined"
    density="comfortable"
    class="mb-4"
  >
    <v-btn value="pending">На перевірці</v-btn>
    <v-btn value="published">Опубліковані</v-btn>
    <v-btn value="rejected">Відхилені</v-btn>
    <v-btn value="deleted">Видалені автором</v-btn>
  </v-btn-toggle>

  <div class="d-flex flex-wrap align-center ga-4 mb-4">
    <v-select
      v-model="categoryId"
      :items="categoryItems"
      label="Категорія"
      clearable
      hide-details
      density="comfortable"
      style="max-width: 360px"
    />
    <template v-if="!fromUsers">
      <v-select
        v-model="onSiteParam"
        :items="siteItems"
        label="Сайт"
        clearable
        hide-details
        density="comfortable"
        style="max-width: 240px"
      />
      <v-select
        v-model="onThreadsParam"
        :items="threadsItems"
        label="Threads"
        clearable
        hide-details
        density="comfortable"
        style="max-width: 240px"
      />
    </template>
    <v-spacer />
    <span v-if="data" class="text-body-2 text-medium-emphasis">Всього: {{ data.total }}</span>
  </div>

  <v-alert v-if="error" type="error" variant="tonal" class="mb-4" :text="error" />

  <v-progress-linear v-if="loading" indeterminate class="mb-4" />

  <v-row v-if="data?.items.length">
    <v-col v-for="post in data.items" :key="post.id" cols="12" md="6" xl="4">
      <PostCard
        :label="post.sourceId ? `з #${post.sourceId}` : `#${post.id}`"
        :date="post.createdAt"
        :note="translationFor(post, langOf(post))?.body ?? ''"
        :category="categoryName(post.category)"
        :image="post.image"
      >
        <template #actions>
          <v-chip
            v-for="lang in languagesOf(post)"
            :key="lang"
            size="small"
            :variant="translationFor(post, langOf(post))?.lang === lang ? 'flat' : 'outlined'"
            :color="translationFor(post, langOf(post))?.lang === lang ? 'primary' : undefined"
            :title="languageLabels[lang]"
            class="text-uppercase"
            @click="selectedLang.set(post.id, lang)"
          >
            {{ lang }}
          </v-chip>
          <PublicationChips :publications="post.publications" />
          <template v-if="post.submittedAt">
            <template v-if="post.deletedAt">
              <v-chip size="small" color="error" variant="tonal">Автор видалив</v-chip>
              <v-chip
                v-if="post.publications.some((p) => p.channel === 'threads')"
                size="small"
                color="error"
                variant="flat"
              >
                Є в Threads: видаліть вручну
              </v-chip>
            </template>
            <v-chip v-else-if="post.rejectedAt" size="small" color="error" variant="tonal">
              Відхилено
            </v-chip>
            <v-chip v-else size="small" color="warning" variant="tonal">Від користувача</v-chip>
            <v-chip v-if="!post.allowComments" size="small" variant="outlined">
              Без коментарів
            </v-chip>
          </template>
          <v-spacer />
          <v-btn
            v-for="channel in freeChannels(post)"
            :key="channel"
            variant="text"
            color="primary"
            :prepend-icon="channelIcons[channel]"
            @click="channel === 'site' ? openSite(post) : openThreads(post)"
          >
            {{ publishLabels[channel] }}
          </v-btn>
          <v-btn
            v-if="post.submittedAt && !post.publishedAt && !post.rejectedAt && !post.deletedAt"
            variant="text"
            color="error"
            prepend-icon="mdi-close-circle-outline"
            @click="toReject = post"
          >
            Відхилити
          </v-btn>
          <v-btn
            :to="{ name: 'spilltea-post', params: { id: post.id } }"
            variant="text"
            prepend-icon="mdi-open-in-new"
          >
            Відкрити
          </v-btn>
        </template>
      </PostCard>
    </v-col>
  </v-row>

  <v-empty-state
    v-else-if="data && !loading"
    icon="mdi-tea-outline"
    title="Постів поки немає"
    :text="
      fromUsers
        ? 'Тут з’являться пости, надіслані з сайту'
        : 'Перекладіть пост у Sources — він з\'явиться тут усіма мовами'
    "
  />

  <PublishDialog v-if="publishing" v-model="publishOpen" :post="publishing" @done="published" />

  <PublishSiteDialog v-if="publishing" v-model="siteOpen" :post="publishing" @done="published" />

  <v-dialog
    :model-value="!!toReject"
    max-width="480"
    @update:model-value="!rejecting && (toReject = null)"
  >
    <v-card
      title="Відхилити пост?"
      text="Він не з'явиться на сайті. Автор побачить «Not published»."
    >
      <v-card-actions>
        <v-spacer />
        <v-btn :disabled="rejecting" @click="toReject = null">Скасувати</v-btn>
        <v-btn color="error" variant="flat" :loading="rejecting" @click="reject">Відхилити</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-pagination
    v-if="data && data.totalPages > 1"
    v-model="page"
    :length="data.totalPages"
    :total-visible="7"
    :disabled="loading"
    class="mt-4"
  />
</template>
