import {
  collection,
  query,
  where,
  orderBy,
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
} from "firebase/firestore"
import { db } from "./config"
import { store } from "@/store"
import { setTasks, setSyncing, setError } from "@/store/slices/taskSlice"
import type { Task, CreateTaskInput, UpdateTaskInput } from "@/types"

export const subscribeToUserTasks = (uid: string): Unsubscribe => {
  store.dispatch(setSyncing(true))

  const userTasksQuery = query(collection(db, "tasks"), where("userId", "==", uid), orderBy("createdAt", "desc"))

  return onSnapshot(
    userTasksQuery,
    (snapshot) => {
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
          groupId: data.groupId,
          userId: data.userId,
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now(),
          completedAt: data.completedAt instanceof Timestamp ? data.completedAt.toMillis() : undefined,
          lastCompletedDate: data.lastCompletedDate || null,
          isGuest: false,
        }
      })
      store.dispatch(setTasks(tasks))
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
    customInterval: input.customInterval || null,
    groupId: input.groupId || null,
    userId: input.userId,
    createdAt: serverTimestamp(),
    completedAt: null,
    lastCompletedDate: null,
    isGuest: false,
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
  if (input.groupId !== undefined) updates.groupId = input.groupId
  await updateDoc(doc(db, "tasks", input.id), updates)
}

export const toggleTask = async (taskId: string, completed: boolean): Promise<void> => {
  await updateDoc(doc(db, "tasks", taskId), {
    completed,
    completedAt: completed ? serverTimestamp() : null,
    lastCompletedDate: completed ? new Date().toISOString() : null,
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
