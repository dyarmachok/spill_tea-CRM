import { defineStore } from 'pinia'
import { ref } from 'vue'

import { spillteaApi } from '@/api/spilltea'

/** Лічильник надісланих із сайту постів, що чекають на перевірку */
export const useSubmissionsStore = defineStore('submissions', () => {
  const pendingTotal = ref(0)

  async function refresh() {
    try {
      pendingTotal.value = (await spillteaApi.list({ submission: 'pending', limit: 1 })).total
    } catch {
      // Лічильник не критичний: помилку покаже сама сторінка QuietSpill
    }
  }

  return { pendingTotal, refresh }
})
