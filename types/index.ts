import { z } from "zod"

export interface Task {
  id: string
  title: string
  description?: string
  completed: boolean
  dueTime?: string
  schedule?: "daily" | "weekly" | "once" | "custom"
  startDate?: number
  completedOn?: string | null
  recurring?: "none" | "daily" | "weekly" | "custom"
  customInterval?: number
  recurrenceDays?: number[]
  recurrenceDates?: string[]
  groupId?: string
  createdAt: number
  completedAt?: number
  lastCompletedDate?: string | null
  calendarAddedAt?: number
  userId: string
}

export interface Group {
  id: string
  name: string
  color: string
  active: boolean
  userId: string
}

export interface DayProgress {
  date: string
  percentage: number
  completedTasks: number
  totalTasks: number
}

export interface DailyProgress {
  id: string
  userId: string
  date: string
  v?: number
  items?: Record<string, { title: string; done: boolean }>
  totalTasks: number
  completedTasks: number
  completionRate: number
  timestamp: number
}

export interface User {
  uid: string
  email: string | null
  displayName: string | null
  photoURL: string | null
}


export type TimeFilter = "7d" | "30d" | "90d" | "365d"

export interface AnalyticsDataPoint {
  date: string
  completionRate: number
  completedTasks: number
  totalTasks: number
}

export type TaskStatus = "pending" | "completed"

export interface CreateTaskInput {
  title: string
  userId: string
  description?: string
  dueTime?: string
  schedule?: "daily" | "weekly" | "once" | "custom"
  startDate?: number
  recurring?: "none" | "daily" | "weekly" | "custom"
  customInterval?: number
  recurrenceDays?: number[]
  recurrenceDates?: string[]
  groupId?: string
  calendarAddedAt?: number
}

export interface UpdateTaskInput {
  id: string
  completed?: boolean
  title?: string
  description?: string
  dueTime?: string
  schedule?: "daily" | "weekly" | "once" | "custom"
  startDate?: number
  completedOn?: string | null
  recurring?: "none" | "daily" | "weekly" | "custom"
  recurrenceDays?: number[]
  recurrenceDates?: string[]
  groupId?: string
  calendarAddedAt?: number
}
