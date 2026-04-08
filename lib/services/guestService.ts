const GUEST_ID_KEY = "tr4cka_guest_id"
const GUEST_SESSION_KEY = "tr4cka_guest_session"
const GUEST_TASKS_KEY = "tr4cka_guest_tasks"
const GUEST_GROUPS_KEY = "tr4cka_guest_groups"
const TASKS_CREATED_KEY = "tr4cka_tasks_created"

function generateGuestId(): string {
  return `guest_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`
}

export function getGuestId(): string {
  if (typeof window === "undefined") return ""
  
  let guestId = localStorage.getItem(GUEST_ID_KEY)
  if (!guestId) {
    guestId = generateGuestId()
    localStorage.setItem(GUEST_ID_KEY, guestId)
    localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify({
      guestId,
      createdAt: Date.now(),
      tasksCreated: 0,
    }))
  }
  return guestId
}

export function getGuestTasks(): import("@/types").Task[] {
  if (typeof window === "undefined") return []
  
  const tasks = localStorage.getItem(GUEST_TASKS_KEY)
  return tasks ? JSON.parse(tasks) : []
}

export function setGuestTasks(tasks: import("@/types").Task[]): void {
  if (typeof window === "undefined") return
  localStorage.setItem(GUEST_TASKS_KEY, JSON.stringify(tasks))
}

export function addGuestTask(task: import("@/types").Task): void {
  const tasks = getGuestTasks()
  tasks.unshift(task)
  setGuestTasks(tasks)
  incrementTasksCreated()
}

export function updateGuestTask(taskId: string, updates: Partial<import("@/types").Task>): void {
  const tasks = getGuestTasks()
  const index = tasks.findIndex((t) => t.id === taskId)
  if (index !== -1) {
    tasks[index] = { ...tasks[index], ...updates }
    setGuestTasks(tasks)
  }
}

export function deleteGuestTask(taskId: string): void {
  const tasks = getGuestTasks().filter((t) => t.id !== taskId)
  setGuestTasks(tasks)
}

export function getGuestGroups(): import("@/types").Group[] {
  if (typeof window === "undefined") return []
  
  const groups = localStorage.getItem(GUEST_GROUPS_KEY)
  return groups ? JSON.parse(groups) : [
    { id: "1", name: "Health", color: "bg-green-500", active: true, userId: "" },
    { id: "2", name: "Work", color: "bg-blue-500", active: true, userId: "" },
    { id: "3", name: "Personal", color: "bg-purple-500", active: true, userId: "" },
  ]
}

export function setGuestGroups(groups: import("@/types").Group[]): void {
  if (typeof window === "undefined") return
  localStorage.setItem(GUEST_GROUPS_KEY, JSON.stringify(groups))
}

export function getTasksCreatedCount(): number {
  if (typeof window === "undefined") return 0
  return parseInt(localStorage.getItem(TASKS_CREATED_KEY) || "0", 10)
}

export function incrementTasksCreated(): void {
  if (typeof window === "undefined") return
  const count = getTasksCreatedCount() + 1
  localStorage.setItem(TASKS_CREATED_KEY, count.toString())
}

export function clearGuestData(): void {
  if (typeof window === "undefined") return
  localStorage.removeItem(GUEST_ID_KEY)
  localStorage.removeItem(GUEST_SESSION_KEY)
  localStorage.removeItem(GUEST_TASKS_KEY)
  localStorage.removeItem(GUEST_GROUPS_KEY)
  localStorage.removeItem(TASKS_CREATED_KEY)
}

export function shouldPromptLogin(): boolean {
  const count = getTasksCreatedCount()
  return count >= 3
}

export function getGuestSession(): import("@/types").GuestSession | null {
  if (typeof window === "undefined") return null
  const session = localStorage.getItem(GUEST_SESSION_KEY)
  return session ? JSON.parse(session) : null
}
