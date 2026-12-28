<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { publicationsApi, type PublishAt, type ScheduleInfo } from '@/api/publications'
import type { SpillTeaPost } from '@/api/spilltea'
import WhenPicker from './WhenPicker.vue'

/** Планування в Threads; на сайт публікують одразу, без діалогу (PublishSiteDialog) */
const props = defineProps<{ post: SpillTeaPost }>()
const emit = defineEmits<{ done: [] }>()
const open = defineModel<boolean>({ required: true })

const schedule = ref<ScheduleInfo | null>(null)
const at = ref<PublishAt>('queue')
const picker = ref<{ valid: boolean } | null>(null)
const saving = ref(false)
const error = ref('')

const hasEnglish = computed(() => props.post.translations.some((t) => t.lang === 'en'))

watch(
  open,
  async (value) => {
    if (!value) return
    error.value = ''
    try {
      schedule.value = await publicationsApi.schedule()
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Не вдалося завантажити розклад'
    }
  },
  { immediate: true },
)

async function submit(when: PublishAt = at.value) {
  saving.value = true
  error.value = ''
  try {
    await publicationsApi.publish(props.post.id, ['threads'], when)
    emit('done')
    open.value = false
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не вдалося запланувати'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <v-dialog v-model="open" max-width="520">
    <v-card title="Опублікувати в Threads">
      <v-card-text>
        <v-alert v-if="error" type="error" variant="tonal" class="mb-4" :text="error" />
        <v-alert
          v-if="!hasEnglish"
          type="warning"
          variant="tonal"
          class="mb-4"
          text="У поста немає англійської версії — публікувати нічого"
        />
        <v-alert
          v-if="schedule && !schedule.publisherEnabled"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-4"
          text="Публікатор на сервері вимкнено (PUBLISHER_ENABLED) — заплановане не опублікується"
        />

        <v-alert
          v-if="schedule && !schedule.threadsEnabled"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-4"
          text="Немає токена Threads — публікація завершиться помилкою"
        />

        <div class="text-subtitle-2 mb-1">Коли</div>
        <WhenPicker ref="picker" v-model="at" allow-queue :next-slot="schedule?.nextSlots[0]" />
        <div class="text-caption text-medium-emphasis">
          Публікується англійська версія. Довгий текст розіб’ється на ланцюжок; частини можна
          змінити після планування.
        </div>
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="open = false">Скасувати</v-btn>
        <v-btn
          v-if="at !== 'now'"
          color="primary"
          variant="tonal"
          prepend-icon="mdi-send"
          :loading="saving"
          :disabled="!hasEnglish"
          @click="submit('now')"
        >
          Опублікувати зараз
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :loading="saving"
          :disabled="!hasEnglish || !picker?.valid"
          @click="submit()"
        >
          {{ at === 'now' ? 'Опублікувати' : 'Запланувати' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
