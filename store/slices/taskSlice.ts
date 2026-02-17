import { createSlice, PayloadAction } from "@reduxjs/toolkit"

export interface Task {
  id: string
  title: string
  completed: boolean
  createdAt: number
  userId: string
  streak?: number
  lastCompletedDate?: string | null
}

interface TaskState {
  tasks: Task[]
  isSyncing: boolean
  lastSyncedAt: number | null
  error: string | null
}

const initialState: TaskState = {
  tasks: [],
  isSyncing: false,
  lastSyncedAt: null,
  error: null,
}

const taskSlice = createSlice({
  name: "tasks",
  initialState,
  reducers: {
    setTasks(state, action: PayloadAction<Task[]>) {
      state.tasks = action.payload
      state.lastSyncedAt = Date.now()
      state.isSyncing = false
      state.error = null
    },
    addTask(state, action: PayloadAction<Task>) {
      state.tasks.unshift(action.payload)
    },
    updateTask(state, action: PayloadAction<Partial<Task> & { id: string }>) {
      const index = state.tasks.findIndex((t) => t.id === action.payload.id)
      if (index !== -1) {
        state.tasks[index] = { ...state.tasks[index], ...action.payload }
      }
    },
    removeTask(state, action: PayloadAction<string>) {
      state.tasks = state.tasks.filter((t) => t.id !== action.payload)
    },
    setSyncing(state, action: PayloadAction<boolean>) {
      state.isSyncing = action.payload
    },
    setError(state, action: PayloadAction<string | null>) {
      state.error = action.payload
      state.isSyncing = false
    },
  },
})

export const { setTasks, addTask, updateTask, removeTask, setSyncing, setError } = taskSlice.actions
export default taskSlice.reducer
