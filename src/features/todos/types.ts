export interface Todo {
  id: string
  title: string
  completed: boolean
  /** Время создания, мс с начала эпохи. */
  createdAt: number
}

export type Filter = 'all' | 'active' | 'completed'

export const MAX_TITLE_LENGTH = 200
