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
  Unsubscribe,
} from "firebase/firestore"
import { db } from "./config"
import { store } from "@/store"
import { setTasks, setSyncing, setError } from "@/store/slices/taskSlice"
import type { Task } from "@/store/slices/taskSlice"

export const subscribeToUserTasks = (uid: string): Unsubscribe => {
  store.dispatch(setSyncing(true))

  const userTasksQuery = query(collection(db, "tasks"), where("userId", "==", uid), orderBy("createdAt", "desc"))

  return onSnapshot(
    userTasksQuery,
    (snapshot) => {
      const tasks: Task[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<Task, "id">),
      }))
      store.dispatch(setTasks(tasks))
    },
    (error) => {
      console.error("Firestore snapshot error:", error)
      store.dispatch(setError(error.message))
    },
  )
}

export const createTask = async (title: string, uid: string): Promise<void> => {
  await addDoc(collection(db, "tasks"), {
    title,
    completed: false,
    userId: uid,
    createdAt: serverTimestamp(),
    streak: 0,
    lastCompletedDate: null,
  })
}

export const toggleTask = async (taskId: string, completed: boolean): Promise<void> => {
  await updateDoc(doc(db, "tasks", taskId), {
    completed,
    lastCompletedDate: new Date().toISOString(),
  })
}

export const deleteTask = async (taskId: string): Promise<void> => {
  await deleteDoc(doc(db, "tasks", taskId))
}
