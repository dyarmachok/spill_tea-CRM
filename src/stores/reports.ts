import { defineStore } from 'pinia'
import { ref } from 'vue'

import { reportsApi } from '@/api/reports'

/** Лічильник нерозглянутих скарг для меню */
export const useReportsStore = defineStore('reports', () => {
  const openTotal = ref(0)

  async function refresh() {
    try {
      openTotal.value = (await reportsApi.list({ limit: 1 })).openTotal
    } catch {
      // Лічильник не критичний: помилку покаже сама сторінка скарг
    }
  }

  return { openTotal, refresh }
})
