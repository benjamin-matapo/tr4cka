import { collection, addDoc, serverTimestamp, Timestamp } from "firebase/firestore"
import { db } from "@/lib/firebase/config"
import type { Task, MergeResult } from "@/types"
import { clearGuestData, getGuestTasks, getGuestGroups } from "./guestService"

export async function mergeGuestTasksToUser(userId: string): Promise<MergeResult> {
  const guestTasks = getGuestTasks()
  const guestGroups = getGuestGroups()
  
  let merged = 0
  let failed = 0

  try {
    for (const task of guestTasks) {
      try {
        await addDoc(collection(db, "tasks"), {
          title: task.title,
          description: task.description || null,
          completed: task.completed,
          dueTime: task.dueTime || null,
          recurring: task.recurring || "none",
          customInterval: task.customInterval || null,
          groupId: task.groupId || null,
          userId,
          createdAt: Timestamp.fromMillis(task.createdAt),
          completedAt: task.completedAt ? Timestamp.fromMillis(task.completedAt) : null,
          isGuest: false,
        })
        merged++
      } catch {
        failed++
      }
    }

    for (const group of guestGroups) {
      try {
        await addDoc(collection(db, "groups"), {
          name: group.name,
          color: group.color,
          active: group.active,
          userId,
          createdAt: serverTimestamp(),
        })
      } catch {
        // Groups merge is best-effort
      }
    }

    clearGuestData()
    
    return { merged, failed }
  } catch (error) {
    console.error("Merge failed:", error)
    return { merged, failed: guestTasks.length }
  }
}

export async function migrateExistingTasks(userId: string): Promise<number> {
  const guestTasks = getGuestTasks()
  let migrated = 0

  for (const task of guestTasks) {
    try {
      await addDoc(collection(db, "tasks"), {
        title: task.title,
        completed: task.completed,
        userId,
        createdAt: Timestamp.fromMillis(task.createdAt),
        streak: 0,
        lastCompletedDate: null,
      })
      migrated++
    } catch {
      break
    }
  }

  if (migrated === guestTasks.length) {
    clearGuestData()
  }

  return migrated
}
