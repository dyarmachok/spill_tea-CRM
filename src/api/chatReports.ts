import { request, toQueryString, type Paginated } from './http'
import type { ReportReason, ReportStatus } from './reports'

/** ban — порушник більше не може писати в чатах; dismiss — без наслідків; unban — повернути чати */
export type ChatReportAction = 'ban' | 'dismiss' | 'unban'

export interface ChatReport {
  id: number
  reason: ReportReason
  details: string | null
  /** Копія переписки на момент скарги */
  messages: { fromReported: boolean; text: string; createdAt: string }[]
  status: ReportStatus
  createdAt: string
  resolvedAt: string | null
  /** null — порушник видалив акаунт */
  reportedUserId: number | null
  /** Скільки скарг на чати цього користувача є загалом */
  reportsAgainstUser: number
  banned: boolean
}

export interface ChatReportsPage extends Paginated<ChatReport> {
  openTotal: number
}

export const chatReportsApi = {
  list: (query: { status?: ReportStatus; page?: number; limit?: number } = {}) =>
    request<ChatReportsPage>(`/api/chat-reports?${toQueryString(query)}`),

  resolve: (id: number, action: ChatReportAction) =>
    request<null>(`/api/chat-reports/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
}
