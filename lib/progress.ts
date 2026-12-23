import { format, getDay, parseISO } from "date-fns"
import { addLocalDays, parseDateKey, toDateKey } from "./dates"
import type { Task } from "@/types"

export const STREAK_THRESHOLD = 75

export function tasksForDate(tasks: Task[], date: Date): Task[] {
  const dateKey = toDateKey(date)
  const startForTask = (task: Task) => {
    const startDate = task.startDate || task.createdAt
    return startDate ? toDateKey(new Date(startDate)) : dateKey
  }

  return tasks.filter((task) => {
    const schedule = task.schedule || (task.recurring === "weekly" ? "weekly" : "daily")
    if (startForTask(task) > dateKey) return false

    if (schedule === "weekly") {
      const start = parseDateKey(startForTask(task))
      return getDay(start) === getDay(date)
    }

    if (schedule === "custom") {
      if (task.recurrenceDates?.length) {
        return task.recurrenceDates.includes(dateKey)
      }
      return (task.recurrenceDays || []).includes(getDay(date))
    }

    if (schedule === "once") {
      if (task.completedOn && dateKey > task.completedOn) return false
      return true
    }

    return true
  })
}

export function buildDayRecord(
  userId: string,
  date: Date,
  tasks: Task[],
  doneTaskIds: string[] = [],
): {
  userId: string
  date: string
  v: 2
  items: Record<string, { title: string; done: boolean }>
  totalTasks: number
  completedTasks: number
  completionRate: number | null
} {
  const items: Record<string, { title: string; done: boolean }> = {}
  const scheduled = tasksForDate(tasks, date)
  for (const task of scheduled) {
    const schedule = task.schedule || "daily"
    const done = schedule === "once" && task.completedOn
      ? task.completedOn === toDateKey(date)
      : doneTaskIds.includes(task.id)
    items[task.id] = { title: task.title, done }
  }
  const totalTasks = scheduled.length
  const completedTasks = Object.values(items).filter((item) => item.done).length
  return {
    userId,
    date: toDateKey(date),
    v: 2,
    items,
    totalTasks,
    completedTasks,
    completionRate: totalTasks === 0 ? null : completionRate(completedTasks, totalTasks),
  }
}

export function missingDates(latestDate: string | null, yesterday: string, limit = 365): string[] {
  if (!latestDate || latestDate >= yesterday) return []
  const result: string[] = []
  let date = addLocalDays(latestDate, 1)
  while (date <= yesterday && result.length < limit) {
    result.push(date)
    date = addLocalDays(date, 1)
  }
  return result
}

export function completionRate(completedTasks: number, totalTasks: number): number {
  return totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100)
}

export interface StreakDayRecord {
  date: string
  totalTasks: number
  completedTasks: number
  completionRate?: number | null
  v?: number
}

export function currentStreak(records: StreakDayRecord[], today: string): number {
  const byDate = new Map(records.map((record) => [record.date, record]))
  let streak = 0
  let date = today

  const todayRecord = byDate.get(today)
  if (todayRecord) {
    const rate = todayRecord.totalTasks === 0
      ? null
      : todayRecord.completionRate ?? completionRate(todayRecord.completedTasks, todayRecord.totalTasks)
    if (rate !== null && rate >= STREAK_THRESHOLD) {
      streak++
    }
  }

  date = addLocalDays(today, -1)
  let daysChecked = 0
  while (daysChecked < 366) {
    daysChecked++
    const record = byDate.get(date)
    if (!record) {
      date = addLocalDays(date, -1)
      continue
    }
    if (record.totalTasks === 0) {
      date = addLocalDays(date, -1)
      continue
    }
    const rate = record.completionRate ?? completionRate(record.completedTasks, record.totalTasks)
    if (rate >= STREAK_THRESHOLD) {
      streak++
      date = addLocalDays(date, -1)
    } else {
      break
    }
  }
  return streak
}
