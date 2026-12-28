import { request, toQueryString, type Paginated } from './http'

export type ReportTarget = 'post' | 'comment'
export type ReportStatus = 'open' | 'resolved' | 'dismissed'
/** remove — коментар видаляється, пост знімається з сайту; dismiss — вміст лишається */
export type ReportAction = 'remove' | 'dismiss'
export type ReportReason =
  'spam' | 'bully' | 'doxx' | 'hate' | 'violence' | 'sexual' | 'selfharm' | 'fake' | 'other'

export interface Report {
  id: number
  targetType: ReportTarget
  postId: number
  /** null — скарга на пост або коментар уже видалено */
  commentId: number | null
  reason: ReportReason
  details: string | null
  /** Текст на момент скарги */
  targetText: string
  status: ReportStatus
  createdAt: string
  resolvedAt: string | null
  /** Вміст ще видно на сайті */
  visible: boolean
  /** Пост опубліковано в Threads */
  inThreads: boolean
}

export interface ReportsPage extends Paginated<Report> {
  /** Нерозглянутих скарг усього */
  openTotal: number
}

export interface ReportsQuery {
  status?: ReportStatus
  page?: number
  limit?: number
}

export const reportsApi = {
  list: (query: ReportsQuery = {}) => request<ReportsPage>(`/api/reports?${toQueryString(query)}`),

  resolve: (id: number, action: ReportAction) =>
    request<{ closed: number }>(`/api/reports/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
}
