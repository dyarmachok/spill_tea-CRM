<script setup lang="ts">
import { ref, watch } from 'vue'

import { publicationsApi } from '@/api/publications'
import type { SpillTeaPost } from '@/api/spilltea'
import { translationFor } from '@/utils/languages'

/** Публікація на сайт: лише підтвердження, одразу, без розкладу */
const props = defineProps<{ post: SpillTeaPost }>()
const emit = defineEmits<{ done: [] }>()
const open = defineModel<boolean>({ required: true })

const saving = ref(false)
const error = ref('')

watch(open, (value) => {
  if (value) error.value = ''
})

async function submit() {
  saving.value = true
  error.value = ''
  try {
    await publicationsApi.publish(props.post.id, ['site'], 'now')
    emit('done')
    open.value = false
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не вдалося опублікувати'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <v-dialog v-model="open" max-width="480" :persistent="saving">
    <v-card title="Опублікувати на сайті?">
      <v-card-text>
        <v-alert v-if="error" type="error" variant="tonal" class="mb-4" :text="error" />
        <div class="preview mb-3">{{ translationFor(post, 'en')?.body }}</div>
        <div class="text-caption text-medium-emphasis">
          Англійська версія з’явиться на сайті одразу.
        </div>
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" :disabled="saving" @click="open = false">Скасувати</v-btn>
        <v-btn color="primary" variant="flat" :loading="saving" @click="submit">Опублікувати</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.preview {
  white-space: pre-wrap;
  max-height: 240px;
  overflow-y: auto;
}
</style>
