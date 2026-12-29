import { request, toQueryString, type Paginated } from './http'

export type UserRole = 'user' | 'admin'

export interface AdminUser {
  id: number
  email: string
  /** Випадковий нікнейм, ніде не показується */
  username: string
  role: UserRole
  createdAt: string
}

export interface UsersQuery {
  role?: UserRole
  /** Пошук за email */
  q?: string
  page?: number
  limit?: number
}

export const usersApi = {
  list: (query: UsersQuery = {}) => request<Paginated<AdminUser>>(`/api/users?${toQueryString(query)}`),
}
