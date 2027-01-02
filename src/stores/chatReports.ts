import { defineStore } from 'pinia'
import { ref } from 'vue'

import { chatReportsApi } from '@/api/chatReports'

/** Лічильник нерозглянутих скарг на чати для меню */
export const useChatReportsStore = defineStore('chatReports', () => {
  const openTotal = ref(0)

  async function refresh() {
    try {
      openTotal.value = (await chatReportsApi.list({ limit: 1 })).openTotal
    } catch {
      // Лічильник не критичний: помилку покаже сама сторінка скарг на чати
    }
  }

  return { openTotal, refresh }
})
