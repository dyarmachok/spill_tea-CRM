import { ref } from 'vue'

import { publicationsApi } from '@/api/publications'

/** Публікація на сайт: лише підтвердження, одразу, без розкладу */
export function usePublishToSite(done: () => void, fail: (message: string) => void) {
  /** id поста, що зараз публікується */
  const publishingId = ref<number | null>(null)

  async function publishToSite(postId: number) {
    if (!confirm('Опублікувати на сайті зараз?')) return
    publishingId.value = postId
    try {
      await publicationsApi.publish(postId, ['site'], 'now')
      done()
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Не вдалося опублікувати')
    } finally {
      publishingId.value = null
    }
  }

  return { publishingId, publishToSite }
}
