import { request, toQueryString, type Paginated } from './http'
import type { Publication } from './publications'
import type { PostImage } from './sources'

/** en — мова сайту, uk — лише для CRM */
export type Language = 'en' | 'uk'

export interface SpillTeaCategory {
  id: number
  slug: string
  /** Англійська (основна) назва */
  name: string
  /** Назви всіма мовами, ключ — код мови */
  names: Partial<Record<Language, string>>
}

export interface SpillTeaTranslation {
  id: number
  lang: Language
  slug: string
  body: string
  bodyFormat: 'text' | 'markdown'
  model: string | null
  /** Лайки з ideer на момент імпорту */
  seedLikesCount: number
  likesCount: number
  commentsCount: number
}

/** Пост, перекладений з ideer (en + uk); куди публікувати — вирішується в CRM */
export interface SpillTeaPost {
  id: number
  /** id вихідного поста в ideer */
  sourceId: number | null
  category: SpillTeaCategory | null
  image: PostImage | null
  /** Опубліковано на сайті; null — ні */
  publishedAt: string | null
  /** Надіслано користувачем із сайту; null — імпорт */
  submittedAt: string | null
  rejectedAt: string | null
  /** Видалено автором; копія лишена через скаргу або Threads */
  deletedAt: string | null
  allowComments: boolean
  createdAt: string
  updatedAt: string
  translations: SpillTeaTranslation[]
  /** Публікації на сайт / в Threads */
  publications: Publication[]
}

export interface SpillTeaQuery {
  page?: number
  limit?: number
  categoryId?: number
  /** true — опубліковані на сайті, false — ще ні */
  onSite?: boolean
  /** true — опубліковані в Threads, false — ще ні */
  onThreads?: boolean
  /** Надіслані з сайту; none — без них */
  submission?: 'pending' | 'rejected' | 'all' | 'none' | 'deleted'
}

export const spillteaApi = {
  list: (query: SpillTeaQuery = {}) =>
    request<Paginated<SpillTeaPost>>(`/api/spilltea?${toQueryString(query)}`),
  get: (id: number) => request<SpillTeaPost>(`/api/spilltea/${id}`),
  reject: (id: number) => request<SpillTeaPost>(`/api/spilltea/${id}/reject`, { method: 'POST' }),
  categories: () => request<SpillTeaCategory[]>('/api/spilltea/categories'),
}
