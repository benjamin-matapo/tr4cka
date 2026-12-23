import { toDateKey } from "@/lib/dates"
import type { AppDispatch, RootState } from "@/store"
import type { Task, CreateTaskInput } from "@/types"
import { setError, setSyncing, clearLoadedState } from "./taskSlice"
import {
  createTask as createTaskFirestore,
  deleteTask as deleteTaskFirestore,
  subscribeToUserTasks,
  toggleTask as toggleTaskFirestore,
  updateTask as updateTaskFirestore,
} from "@/lib/firebase/taskService"
import { subscribeToUserGroups } from "@/lib/firebase/groupService"
import { subscribeToUserProgress } from "@/lib/firebase/progressService"

export const createTaskAction =
  (params: Omit<CreateTaskInput, "userId"> & { uid: string }) =>
  async (dispatch: AppDispatch) => {
    const { uid, ...rest } = params
    try {
      return await createTaskFirestore({ ...rest, userId: uid })
    } catch (error) {
      dispatch(setError(`Could not create task: ${error instanceof Error ? error.message : String(error)}`))
    }
  }

export const toggleTaskAction =
  (taskId: string, completed: boolean, uid?: string | null, date?: string) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    if (!uid) throw new Error("Sign-in required")
    const task = getState().tasks.tasks.find((item) => item.id === taskId)
    try {
      await toggleTaskFirestore(
        taskId,
        completed,
        date || toDateKey(new Date()),
        task?.schedule || "daily",
      )
    } catch (error) {
      dispatch(setError(`Could not update task: ${error instanceof Error ? error.message : String(error)}`))
    }
  }

export const updateTaskAction =
  (taskId: string, updates: Partial<Task>, uid?: string | null) =>
  async (dispatch: AppDispatch) => {
    if (!uid) throw new Error("Sign-in required")
    try {
      await updateTaskFirestore({ id: taskId, ...updates })
    } catch (error) {
      dispatch(setError(`Could not update task: ${error instanceof Error ? error.message : String(error)}`))
    }
  }

export const deleteTaskAction =
  (taskId: string, uid?: string | null) =>
  async (dispatch: AppDispatch) => {
    if (!uid) throw new Error("Sign-in required")
    try {
      await deleteTaskFirestore(taskId)
    } catch (error) {
      dispatch(setError(`Could not delete task: ${error instanceof Error ? error.message : String(error)}`))
    }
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
