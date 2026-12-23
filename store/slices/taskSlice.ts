import { createSlice, PayloadAction } from "@reduxjs/toolkit"
import type { Task, Group } from "@/types"

interface TaskState {
  tasks: Task[]
  groups: Group[]
  isSyncing: boolean
  lastSyncedAt: number | null
  error: string | null
  tasksLoaded: boolean
  groupsLoaded: boolean
  progressLoaded: boolean
}

const initialState: TaskState = {
  tasks: [],
  groups: [],
  isSyncing: false,
  lastSyncedAt: null,
  error: null,
  tasksLoaded: false,
  groupsLoaded: false,
  progressLoaded: false,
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
    setGroups(state, action: PayloadAction<Group[]>) {
      state.groups = action.payload
    },
    setTasksLoaded(state) {
      state.tasksLoaded = true
    },
    setGroupsLoaded(state) {
      state.groupsLoaded = true
    },
    setProgressLoaded(state) {
      state.progressLoaded = true
    },
    clearLoadedState(state) {
      state.tasksLoaded = false
      state.groupsLoaded = false
      state.progressLoaded = false
    },
    addGroup(state, action: PayloadAction<Group>) {
      state.groups.push(action.payload)
    },
    updateGroup(state, action: PayloadAction<Partial<Group> & { id: string }>) {
      const index = state.groups.findIndex((g) => g.id === action.payload.id)
      if (index !== -1) {
        state.groups[index] = { ...state.groups[index], ...action.payload }
      }
    },
    removeGroup(state, action: PayloadAction<string>) {
      state.groups = state.groups.filter((g) => g.id !== action.payload)
    },
    toggleGroupActive(state, action: PayloadAction<string>) {
      const index = state.groups.findIndex((g) => g.id === action.payload)
      if (index !== -1) {
        state.groups[index].active = !state.groups[index].active
      }
    },
    clearTasks(state) {
      state.tasks = []
      state.groups = []
    },
  },
})

export const {
  setTasks,
  addTask,
  updateTask,
  removeTask,
  setSyncing,
  setError,
  setGroups,
  setTasksLoaded,
  setGroupsLoaded,
  setProgressLoaded,
  clearLoadedState,
  addGroup,
  updateGroup,
  removeGroup,
  toggleGroupActive,
  clearTasks,
} = taskSlice.actions

export default taskSlice.reducer
