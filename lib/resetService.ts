import { doc, writeBatch } from "firebase/firestore"
import { db } from "@/lib/firebase/config"
import type { AppDispatch } from "@/store"
import { setTasks } from "@/store/slices/taskSlice"
import type { Task } from "@/types"
import { saveDailyProgress } from "./services/analyticsService"

const LAST_RESET_KEY = "tr4cka_last_reset_date"
const GUEST_STORAGE_KEY = "tr4cka_guest_tasks"
const GUEST_HISTORY_KEY = "tr4cka_guest_history"

const getDateKey = (date: Date) => date.toISOString().split("T")[0]

const upsertGuestSnapshot = (date: string, tasks: Task[]) => {
  const totalTasks = tasks.length
  const completedTasks = tasks.filter((task) => task.completed).length
  const completionRate = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100)
  const snapshot = { date, totalTasks, completedTasks, completionRate }

  const historyRaw = localStorage.getItem(GUEST_HISTORY_KEY)
  const history = historyRaw ? (JSON.parse(historyRaw) as Array<typeof snapshot>) : []
  const existingIndex = history.findIndex((entry) => entry.date === date)
  if (existingIndex >= 0) {
    history[existingIndex] = snapshot
  } else {
    history.push(snapshot)
  }
  localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(history))
}

export const getGuestHistory = () => {
  const historyRaw = localStorage.getItem(GUEST_HISTORY_KEY)
  if (!historyRaw) return []
  try {
    return JSON.parse(historyRaw) as Array<{
      date: string
      totalTasks: number
      completedTasks: number
      completionRate: number
    }>
  } catch {
    return []
  }
}

export const saveCurrentDaySnapshot = async (tasks: Task[], uid?: string | null) => {
  const today = getDateKey(new Date())
  const totalTasks = tasks.length
  const completedTasks = tasks.filter((task) => task.completed).length

  if (uid) {
    await saveDailyProgress(uid, today, totalTasks, completedTasks)
    return
  }

  upsertGuestSnapshot(today, tasks)
}

export const checkAndResetIfNeeded = async (tasks: Task[], uid: string | null | undefined, dispatch: AppDispatch) => {
  const today = getDateKey(new Date())
  const lastReset = localStorage.getItem(LAST_RESET_KEY)

  if (lastReset === today) return

  const yesterday = getDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000))
  if (uid) {
    await saveDailyProgress(uid, yesterday, tasks.length, tasks.filter((task) => task.completed).length)
  } else {
    upsertGuestSnapshot(yesterday, tasks)
  }

  const updatedTasks = tasks.map((task) =>
    task.recurring === "daily" && task.completed
      ? { ...task, completed: false, completedAt: undefined, lastCompletedDate: null }
      : task,
  )

  dispatch(setTasks(updatedTasks))

  if (uid) {
    const batch = writeBatch(db)
    let hasUpdates = false
    tasks.forEach((task) => {
      if (task.recurring === "daily" && task.completed) {
        batch.update(doc(db, "tasks", task.id), {
          completed: false,
          completedAt: null,
          lastCompletedDate: null,
        })
        hasUpdates = true
      }
    })
    if (hasUpdates) {
      await batch.commit()
    }
  } else {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(updatedTasks))
  }

  localStorage.setItem(LAST_RESET_KEY, today)
}
