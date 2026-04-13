import { collection, query, where, getDocs, writeBatch, doc, Timestamp } from "firebase/firestore"
import { db } from "@/lib/firebase/config"
import { saveDailyProgress } from "./analyticsService"
import type { Task } from "@/types"

const LAST_RESET_KEY = "tr4cka_last_reset_date"

function isNewDay(): boolean {
  if (typeof window === "undefined") return false
  
  const today = new Date().toISOString().split("T")[0]
  const lastReset = localStorage.getItem(LAST_RESET_KEY)
  
  if (!lastReset || lastReset !== today) {
    localStorage.setItem(LAST_RESET_KEY, today)
    return true
  }
  return false
}

export async function checkAndResetDailyTasks(uid: string): Promise<{ reset: boolean; count: number }> {
  if (!isNewDay()) {
    return { reset: false, count: 0 }
  }

  try {
    const tasksQuery = query(collection(db, "tasks"), where("userId", "==", uid))
    const snapshot = await getDocs(tasksQuery)
    
    const tasks: Task[] = snapshot.docs.map((docSnap) => {
      const data = docSnap.data()
      return {
        id: docSnap.id,
        title: data.title || "",
        completed: data.completed || false,
        recurring: data.recurring || "none",
        userId: data.userId || "",
        createdAt: data.createdAt instanceof Timestamp 
          ? data.createdAt.toMillis() 
          : Date.now(),
        completedAt: data.completedAt instanceof Timestamp
          ? data.completedAt.toMillis()
          : undefined,
        lastCompletedDate: data.lastCompletedDate || null,
        description: data.description,
        dueTime: data.dueTime,
        groupId: data.groupId,
        customInterval: data.customInterval,
        isGuest: false,
      }
    })

    if (tasks.length === 0) {
      return { reset: false, count: 0 }
    }

    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split("T")[0]
    const totalTasks = tasks.length
    const completedYesterday = tasks.filter((t) => t.completed).length
    
    await saveDailyProgress(uid, yesterday, totalTasks, completedYesterday)

    const batch = writeBatch(db)
    let resetCount = 0

    tasks.forEach((task) => {
      if ((task.recurring === "daily" || task.recurring === "weekly") && task.completed) {
        const taskRef = doc(db, "tasks", task.id)
        batch.update(taskRef, {
          completed: false,
          completedAt: null,
          lastCompletedDate: new Date().toISOString(),
        })
        resetCount++
      }
    })

    if (resetCount > 0) {
      await batch.commit()
    }

    return { reset: true, count: resetCount }
  } catch (error) {
    console.error("Daily reset failed:", error)
    return { reset: false, count: 0 }
  }
}

export function resetGuestTasks(): { count: number } {
  if (!isNewDay()) {
    return { count: 0 }
  }

  try {
    const tasks = JSON.parse(localStorage.getItem("tr4cka_guest_tasks") || "[]")
    let resetCount = 0

    const updatedTasks = tasks.map((task: Task) => {
      if ((task.recurring === "daily" || task.recurring === "weekly") && task.completed) {
        task.completed = false
        task.completedAt = undefined
        resetCount++
      }
      return task
    })

    if (resetCount > 0) {
      localStorage.setItem("tr4cka_guest_tasks", JSON.stringify(updatedTasks))
    }

    return { count: resetCount }
  } catch {
    return { count: 0 }
  }
}
