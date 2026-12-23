import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
  writeBatch,
  getDocs,
  Unsubscribe,
  getDoc,
  setDoc,
} from "firebase/firestore"
import { db } from "./config"
import { store } from "@/store"
import { setTasks, setTasksLoaded, setSyncing, setError } from "@/store/slices/taskSlice"
import type { Task, CreateTaskInput, UpdateTaskInput } from "@/types"
import { reconcileDayRecords } from "./progressService"

export const subscribeToUserTasks = (uid: string): Unsubscribe => {
  store.dispatch(setSyncing(true))

  const userTasksQuery = query(collection(db, "tasks"), where("userId", "==", uid))

  return onSnapshot(
    userTasksQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.metadata.fromCache) return
      const tasks: Task[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data()
        return {
          id: docSnap.id,
          title: data.title,
          description: data.description,
          completed: data.completed,
          dueTime: data.dueTime,
          recurring: data.recurring || "none",
          schedule: data.schedule || (data.recurring === "weekly" ? "weekly" : "daily"),
          startDate: data.startDate instanceof Timestamp
            ? data.startDate.toMillis()
            : data.createdAt instanceof Timestamp
              ? data.createdAt.toMillis()
              : undefined,
          completedOn: data.completedOn || null,
          customInterval: data.customInterval,
          recurrenceDays: data.recurrenceDays || [],
          recurrenceDates: data.recurrenceDates || [],
          groupId: data.groupId,
          userId: data.userId,
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now(),
          completedAt: data.completedAt instanceof Timestamp ? data.completedAt.toMillis() : undefined,
          lastCompletedDate: data.lastCompletedDate || null,
          calendarAddedAt: data.calendarAddedAt instanceof Timestamp ? data.calendarAddedAt.toMillis() : data.calendarAddedAt || undefined,
        }
      })
      store.dispatch(setTasks(tasks))
      store.dispatch(setTasksLoaded())
      void reconcileDayRecords(uid).catch((error) => {
        store.dispatch(setError(`Could not save daily progress: ${error instanceof Error ? error.message : String(error)}`))
      })
    },
    (error) => {
      store.dispatch(setError(error.message))
    },
  )
}

export const createTask = async (input: CreateTaskInput): Promise<string> => {
  const docRef = await addDoc(collection(db, "tasks"), {
    title: input.title,
    description: input.description || null,
    completed: false,
    dueTime: input.dueTime || null,
    recurring: input.recurring || "none",
    schedule: input.schedule || "daily",
    startDate: input.startDate ? Timestamp.fromMillis(input.startDate) : serverTimestamp(),
    completedOn: null,
    customInterval: input.customInterval || null,
    recurrenceDays: input.recurrenceDays || [],
    recurrenceDates: input.recurrenceDates || [],
    groupId: input.groupId || null,
    userId: input.userId,
    createdAt: serverTimestamp(),
    completedAt: null,
    lastCompletedDate: null,
    calendarAddedAt: input.calendarAddedAt || null,
  })
  return docRef.id
}

export const updateTask = async (input: UpdateTaskInput): Promise<void> => {
  const updates: Record<string, any> = {}
  if (input.completed !== undefined) {
    updates.completed = input.completed
    updates.completedAt = input.completed ? serverTimestamp() : null
  }
  if (input.title !== undefined) updates.title = input.title
  if (input.description !== undefined) updates.description = input.description
  if (input.dueTime !== undefined) updates.dueTime = input.dueTime
  if (input.recurring !== undefined) updates.recurring = input.recurring
  if (input.schedule !== undefined) updates.schedule = input.schedule
  if (input.startDate !== undefined) updates.startDate = Timestamp.fromMillis(input.startDate)
  if (input.completedOn !== undefined) updates.completedOn = input.completedOn
  if (input.recurrenceDays !== undefined) updates.recurrenceDays = input.recurrenceDays
  if (input.recurrenceDates !== undefined) updates.recurrenceDates = input.recurrenceDates
  if (input.groupId !== undefined) updates.groupId = input.groupId
  if (input.calendarAddedAt !== undefined) updates.calendarAddedAt = Timestamp.fromMillis(input.calendarAddedAt)
  await updateDoc(doc(db, "tasks", input.id), updates)
}

export const toggleTask = async (
  taskId: string,
  completed: boolean,
  date: string,
  schedule: "daily" | "weekly" | "once" | "custom",
): Promise<void> => {
  if (schedule === "once") {
    await updateDoc(doc(db, "tasks", taskId), {
      completedOn: completed ? date : null,
    })
  }

  // Update today's day record directly for all schedules.
  const userId = store.getState().auth.user?.uid
  if (!userId) return
  const recordRef = doc(db, "dailyProgress", `${userId}_${date}`)
  const recordSnap = await getDoc(recordRef)
  if (!recordSnap.exists()) return
  const data = recordSnap.data()
  const items = data.items || {}
  const taskSnap = await getDoc(doc(db, "tasks", taskId))
  const taskData = taskSnap.exists() ? taskSnap.data() : null
  const title = taskData?.title || items[taskId]?.title || "Task"
  items[taskId] = { title, done: completed }
  const totalTasks = data.totalTasks || Object.keys(items).length
  const completedTasks = Object.values(items).filter((item: any) => item.done).length
  await setDoc(recordRef, {
    ...data,
    items,
    totalTasks,
    completedTasks,
    completionRate: totalTasks === 0 ? null : Math.round((completedTasks / totalTasks) * 100),
    v: 2,
  })
}

export const deleteTask = async (taskId: string): Promise<void> => {
  await deleteDoc(doc(db, "tasks", taskId))
}

export const deleteAllUserTasks = async (userId: string): Promise<void> => {
  const tasksQuery = query(collection(db, "tasks"), where("userId", "==", userId))
  const snapshot = await getDocs(tasksQuery)
  const batch = writeBatch(db)
  snapshot.docs.forEach((docSnap) => batch.delete(docSnap.ref))
  await batch.commit()
}

export const deleteAllUserData = async (userId: string): Promise<void> => {
  for (const collectionName of ["tasks", "groups", "dailyProgress"]) {
    const snapshot = await getDocs(query(collection(db, collectionName), where("userId", "==", userId)))
    for (let start = 0; start < snapshot.docs.length; start += 500) {
      const batch = writeBatch(db)
      snapshot.docs.slice(start, start + 500).forEach((docSnap) => batch.delete(docSnap.ref))
      await batch.commit()
    }
  }
}
