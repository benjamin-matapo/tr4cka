import { v4 as uuidv4 } from "uuid"
import { toDateKey } from "@/lib/dates"
import type { AppDispatch, RootState } from "@/store"
import type { Task, CreateTaskInput } from "@/types"
import { addTask, removeTask, setError, setSyncing, setTasks, updateTask, clearLoadedState } from "./taskSlice"
import {
  createTask as createTaskFirestore,
  deleteTask as deleteTaskFirestore,
  subscribeToUserTasks,
  toggleTask as toggleTaskFirestore,
  updateTask as updateTaskFirestore,
} from "@/lib/firebase/taskService"
import { subscribeToUserGroups } from "@/lib/firebase/groupService"
import { subscribeToUserProgress } from "@/lib/firebase/progressService"

const GUEST_STORAGE_KEY = "tr4cka_guest_tasks"

const loadGuestTasksFromStorage = (): Task[] => {
  try {
    const stored = localStorage.getItem(GUEST_STORAGE_KEY)
    return stored ? (JSON.parse(stored) as Task[]) : []
  } catch {
    return []
  }
}

const saveGuestTasks = (tasks: Task[]) => {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(tasks))
  } catch {
    // no-op: localStorage can fail in private mode/quota issues
  }
}

export const loadGuestTasksAction = () => (dispatch: AppDispatch) => {
  dispatch(setTasks(loadGuestTasksFromStorage()))
}

export const createTaskAction =
  (params: Omit<CreateTaskInput, "userId"> & { uid?: string | null; isGuest?: boolean }) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const { uid, ...rest } = params
    if (uid) {
      await createTaskFirestore({ ...rest, userId: uid })
      return
    }

    const newTask: Task = {
      id: uuidv4(),
      title: rest.title,
      description: rest.description,
      completed: false,
      dueTime: rest.dueTime,
      recurring: rest.recurring || "none",
      schedule: rest.schedule || "daily",
      startDate: rest.startDate || Date.now(),
      groupId: rest.groupId,
      customInterval: rest.customInterval,
      userId: "guest",
      createdAt: Date.now(),
      completedAt: undefined,
      lastCompletedDate: null,
      isGuest: true,
    }
    dispatch(addTask(newTask))
    saveGuestTasks(getState().tasks.tasks)
  }

export const toggleTaskAction =
  (taskId: string, completed: boolean, uid?: string | null, date?: string) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    if (uid) {
      const task = getState().tasks.tasks.find((item) => item.id === taskId)
      await toggleTaskFirestore(
        taskId,
        completed,
        date || toDateKey(new Date()),
        task?.schedule || "daily",
      )
      return
    }

    dispatch(
      updateTask({
        id: taskId,
        completed,
        completedAt: completed ? Date.now() : undefined,
        lastCompletedDate: completed ? new Date().toISOString() : null,
      }),
    )
    saveGuestTasks(getState().tasks.tasks)
  }

export const updateTaskAction =
  (taskId: string, updates: Partial<Task>, uid?: string | null) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    if (uid) {
      await updateTaskFirestore({ id: taskId, ...updates })
      return
    }

    dispatch(updateTask({ id: taskId, ...updates }))
    saveGuestTasks(getState().tasks.tasks)
  }

export const deleteTaskAction =
  (taskId: string, uid?: string | null) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    if (uid) {
      await deleteTaskFirestore(taskId)
      return
    }

    dispatch(removeTask(taskId))
    saveGuestTasks(getState().tasks.tasks)
  }

export const subscribeToTasksAction =
  (uid: string) =>
  (dispatch: AppDispatch): (() => void) => {
    dispatch(setSyncing(true))
    try {
      return subscribeToUserTasks(uid)
    } catch (error) {
      dispatch(setError(error instanceof Error ? error.message : "Failed to subscribe to tasks"))
      return () => {}
    }
  }

export const subscribeToUserDataAction =
    (uid: string) =>
    (dispatch: AppDispatch): (() => void) => {
      dispatch(clearLoadedState())
      dispatch(setSyncing(true))
      const unsubscribeTasks = subscribeToUserTasks(uid)
      const unsubscribeGroups = subscribeToUserGroups(uid)
      const unsubscribeProgress = subscribeToUserProgress(uid)
      return () => {
        unsubscribeTasks()
        unsubscribeGroups()
        unsubscribeProgress()
      }
    }
