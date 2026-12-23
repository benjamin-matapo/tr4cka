"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import {
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  Repeat,
  Edit3,
  Trash2,
  Calendar as CalendarIcon,
  BarChart3,
  Users,
  Settings,
  Sun,
  Moon,
  Menu,
  LogOut,
  Loader2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { format } from "date-fns"
import { useAppSelector, useAppDispatch } from "@/store/hooks"
import { setTasks, setGroups, addGroup, updateGroup as updateGroupState, setError, clearTasks } from "@/store/slices/taskSlice"
import { clearUser } from "@/store/slices/authSlice"
import { FullCalendar } from "@/components/FullCalendar"
import { ProductivityGraph } from "@/components/ProductivityGraph"
import { signOutUser } from "@/lib/firebase/authService"
import { createGroup, updateGroup } from "@/lib/firebase/groupService"
import { useToday } from "@/hooks/useToday"
import { toDateKey } from "@/lib/dates"
import { tasksForDate } from "@/lib/progress"
import {
  createTaskAction as createTaskThunk,
  deleteTaskAction as deleteTaskThunk,
  subscribeToTasksAction,
  subscribeToUserDataAction,
  toggleTaskAction as toggleTaskThunk,
  updateTaskAction as updateTaskThunk,
} from "@/store/slices/taskActions"
import { deleteAllUserData } from "@/lib/firebase/taskService"
import type { Task, Group, CreateTaskInput } from "@/types"
import { v4 as uuidv4 } from "uuid"

interface NavItem {
  id: string
  label: string
  icon: React.ElementType
}

const navItems: NavItem[] = [
  { id: "today", label: "Today", icon: CheckCircle2 },
  { id: "calendar", label: "Calendar", icon: CalendarIcon },
  { id: "groups", label: "Groups", icon: Users },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
]

const defaultGroups: Group[] = [
  { id: "1", name: "Health", color: "bg-green-500", active: true, userId: "" },
  { id: "2", name: "Work", color: "bg-blue-500", active: true, userId: "" },
  { id: "3", name: "Personal", color: "bg-purple-500", active: true, userId: "" },
]

export default function HomePage() {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const { user, isAuthenticated, isLoading: authLoading } = useAppSelector((state) => state.auth)
  const { tasks, groups, error: dataError } = useAppSelector((state) => state.tasks)
  const { historicalData } = useAppSelector((state) => state.analytics)
  const today = useToday()

  const [activeTab, setActiveTab] = useState("today")
  const [darkMode, setDarkMode] = useState(false)
  const [showTaskDialog, setShowTaskDialog] = useState(false)
  const [showGroupDialog, setShowGroupDialog] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [editingGroup, setEditingGroup] = useState<Group | null>(null)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedDarkMode = localStorage.getItem("darkMode")
      if (savedDarkMode) {
        setDarkMode(JSON.parse(savedDarkMode))
      }
    }
  }, [])

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("darkMode", JSON.stringify(darkMode))
      if (darkMode) {
        document.documentElement.classList.add("dark")
      } else {
        document.documentElement.classList.remove("dark")
      }
    }
  }, [darkMode])

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login")
      return
    }
    if (isAuthenticated && user?.uid) {
      return dispatch(subscribeToUserDataAction(user.uid))
    }
  }, [authLoading, isAuthenticated, user?.uid, dispatch, router])

  const handleSignOut = async () => {
    setIsSigningOut(true)
    try {
      if (isAuthenticated) {
        await signOutUser()
      }
      dispatch(clearUser())
      dispatch(clearTasks())
      router.push("/login")
    } catch (error) {
      dispatch(setError(`Could not sign out: ${error instanceof Error ? error.message : String(error)}`))
    } finally {
      setIsSigningOut(false)
    }
  }

  const handleToggleTask = async (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return

    const todayKey = toDateKey(today)
    const todayRecord = historicalData.find((record) => record.date === todayKey)
    const newCompleted = !todayRecord?.items?.[taskId]?.done

    await dispatch(toggleTaskThunk(taskId, newCompleted, user?.uid, todayKey))
  }

  const handleDeleteTask = async (taskId: string) => {
    await dispatch(deleteTaskThunk(taskId, user?.uid))
  }

  const handleAddTask = async (taskData: Partial<Task>) => {
    if (!user?.uid) {
      dispatch(setError("Sign-in required"))
      return
    }
    const input: Omit<CreateTaskInput, "userId"> & { uid: string } = {
      title: taskData.title || "",
      description: taskData.description,
      recurring: taskData.recurring,
      schedule: taskData.schedule,
      groupId: taskData.groupId,
      dueTime: taskData.dueTime,
      uid: user?.uid,
    }
    await dispatch(createTaskThunk(input))

    setShowTaskDialog(false)
    setEditingTask(null)
  }

  const handleUpdateTask = async (taskData: Partial<Task>) => {
    if (!editingTask) return

    await dispatch(updateTaskThunk(editingTask.id, taskData, user?.uid))

    setShowTaskDialog(false)
    setEditingTask(null)
  }

  const handleAddGroup = (groupData: Partial<Group>) => {
    if (editingGroup) {
      const updated: Group = { ...editingGroup, name: groupData.name || editingGroup.name, color: groupData.color || editingGroup.color }
      dispatch(updateGroupState(updated))
      if (user?.uid) {
        void updateGroup(updated).catch((error) => dispatch(setError(`Could not update group: ${error.message}`)))
      }
      setShowGroupDialog(false)
      setEditingGroup(null)
      return
    }
    const newGroup: Group = {
      id: uuidv4(),
      name: groupData.name || "",
      color: groupData.color || "bg-gray-500",
      active: true,
      userId: user?.uid || "",
    }
    if (user?.uid) {
      dispatch(addGroup(newGroup))
      void createGroup(newGroup).catch((error) => dispatch(setError(`Could not save group: ${error.message}`)))
    }

    setShowGroupDialog(false)
    setEditingGroup(null)
  }

  const handleToggleGroup = (groupId: string) => {
    const group = groups.find((item) => item.id === groupId)
    if (!group) return
    const updated = { ...group, active: !group.active }
    dispatch({ type: "tasks/updateGroup", payload: updated })
    if (user?.uid) {
      void updateGroup(updated).catch((error) => dispatch(setError(`Could not update group: ${error.message}`)))
    }
  }

  const handleExportData = () => {
    const data = {
      tasks,
      groups,
      exportDate: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `tr4cka-backup-${format(new Date(), "yyyy-MM-dd")}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleClearData = () => {
    if (!window.confirm("Clear all tasks, groups and daily progress? This cannot be undone.")) return
    if (!user?.uid) return
    void deleteAllUserData(user.uid)
      .then(() => {
        dispatch(clearTasks())
      })
      .catch((error) => dispatch(setError(`Could not clear data: ${error.message}`)))
  }

  const todayKey = toDateKey(today)
  const todayRecord = historicalData.find((record) => record.date === todayKey)
  const filteredTasks = tasksForDate(tasks, today).filter((t) => {
    const group = groups.find((g) => g.id === t.groupId)
    return group?.active !== false
  })

  const completedToday = filteredTasks.filter((task) => todayRecord?.items?.[task.id]?.done).length
  const todayProgress = filteredTasks.length > 0 ? (completedToday / filteredTasks.length) * 100 : 0

  const getProgressColorText = (percentage: number) => {
    if (percentage >= 75) return "text-green-500"
    if (percentage >= 25) return "text-orange-500"
    return "text-red-500"
  }

  const NavContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b">
        <div className="flex items-center gap-3">
          <img src="/tr4cka-logo.png" alt="tr4cka" className="w-8 h-8 rounded-lg" />
          <div>
            <h1 className="text-lg font-bold">tr4cka</h1>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => (
          <Button
            key={item.id}
            variant={activeTab === item.id ? "default" : "ghost"}
            className="w-full justify-start gap-3"
            onClick={() => {
              setActiveTab(item.id)
              setIsSidebarOpen(false)
            }}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Button>
        ))}
      </nav>

      <div className="p-4 border-t space-y-4">
        <div className="flex items-center justify-between px-2">
          <Sun className="h-4 w-4 text-amber-500" />
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="relative w-12 h-6 bg-muted rounded-full transition-colors"
          >
            <div
              className={`absolute top-1 w-4 h-4 bg-primary rounded-full transition-transform ${
                darkMode ? "translate-x-7" : "translate-x-1"
              }`}
            />
          </button>
          <Moon className="h-4 w-4 text-blue-500" />
        </div>

        {isAuthenticated && (
          <div className="flex items-center gap-3 px-2">
            {user?.photoURL && (
              <img
                src={user.photoURL}
                alt={user.displayName || "User"}
                className="w-8 h-8 rounded-full"
              />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.displayName}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              disabled={isSigningOut}
            >
              {isSigningOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  )

  const renderContent = () => {
    switch (activeTab) {
      case "today":
        return (
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="space-y-6"
          >
            <Card className="border-2 bg-gradient-to-br from-card to-card/50 shadow-lg">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center justify-between text-xl">
                  <span className="font-semibold tracking-tight">Today's Progress</span>
                  <motion.span 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                    className={`text-3xl font-bold ${getProgressColorText(todayProgress)}`}
                  >
                    {Math.round(todayProgress)}%
                  </motion.span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <Progress value={todayProgress} className="h-4 shadow-inner" />
                  <div className="flex justify-between text-sm font-medium">
                    <span className="text-muted-foreground">
                      {completedToday} of {filteredTasks.length} tasks completed
                    </span>
                    <span className={filteredTasks.length - completedToday > 0 ? "text-orange-500" : "text-green-500"}>
                      {filteredTasks.length - completedToday} remaining
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Button
                onClick={() => {
                  setEditingTask(null)
                  setShowTaskDialog(true)
                }}
                className="w-full h-12 text-base font-medium shadow-md hover:shadow-lg transition-all duration-200"
                size="lg"
              >
                <Plus className="mr-2 h-5 w-5" />
                Add New Task
              </Button>
            </motion.div>

            <div className="space-y-3">
              {filteredTasks.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <Card className="border-2 border-dashed">
                    <CardContent className="py-16 text-center">
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                      >
                        <CheckCircle2 className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                      </motion.div>
                      <h3 className="text-lg font-semibold mb-2">No tasks yet</h3>
                      <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                        Create your first task to start tracking your daily progress
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              ) : (
                filteredTasks.map((task, index) => {
                  const group = groups.find((g) => g.id === task.groupId)
                  const isDone = todayRecord?.items?.[task.id]?.done === true
                  return (
                    <motion.div
                      key={task.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: index * 0.05, duration: 0.3 }}
                    >
                      <Card 
                        className={`transition-all duration-200 hover:shadow-md ${isDone ? "opacity-60 bg-muted/30" : "hover:scale-[1.01]"}`}
                      >
                        <CardContent 
                          className="p-4 cursor-pointer" 
                          onClick={() => handleToggleTask(task.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => e.key === 'Enter' && handleToggleTask(task.id)}
                          aria-label={`Toggle task: ${task.title}`}
                        >
                          <div className="flex items-start gap-4">
                            <div className="flex-shrink-0 mt-0.5">
                              <motion.div
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                              >
                                {isDone ? (
                                  <CheckCircle2 className="h-7 w-7 text-green-500 drop-shadow-sm" />
                                ) : (
                                  <Circle className="h-7 w-7 text-muted-foreground hover:text-primary transition-colors" />
                                )}
                              </motion.div>
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className={`font-semibold text-base ${isDone ? "line-through text-muted-foreground" : "text-foreground"}`}>
                                  {task.title}
                                </h3>
                                {group && (
                                  <Badge variant="secondary" className={`${group.color} text-white text-xs font-medium px-2.5 py-0.5`}>
                                    {group.name}
                                  </Badge>
                                )}
                              </div>

                              {task.description && (
                                <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{task.description}</p>
                              )}

                              <div className="flex items-center gap-4 mt-2.5 text-xs text-muted-foreground">
                                {task.dueTime && (
                                  <div className="flex items-center gap-1.5 bg-muted/50 px-2 py-1 rounded-full">
                                    <Clock className="h-3.5 w-3.5" />
                                    <span className="font-medium">{task.dueTime}</span>
                                  </div>
                                )}
                                {task.schedule && (
                                  <div className="flex items-center gap-1.5 bg-muted/50 px-2 py-1 rounded-full">
                                    <Repeat className="h-3.5 w-3.5" />
                                    <span className="font-medium capitalize">{task.schedule === "once" ? "One-off" : task.schedule}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="hover:bg-accent"
                                onClick={() => {
                                  setEditingTask(task)
                                  setShowTaskDialog(true)
                                }}
                                aria-label="Edit task"
                              >
                                <Edit3 className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => handleDeleteTask(task.id)}
                                aria-label="Delete task"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  )
                })
              )}
            </div>
          </motion.div>
        )

      case "calendar":
        return <FullCalendar />

      case "analytics":
        return <ProductivityGraph />

      case "groups":
        return (
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ duration: 0.4 }}
            className="space-y-6"
          >
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Button
                onClick={() => {
                  setEditingGroup(null)
                  setShowGroupDialog(true)
                }}
                className="w-full h-12 text-base font-medium shadow-md hover:shadow-lg transition-all duration-200"
                size="lg"
              >
                <Plus className="mr-2 h-5 w-5" />
                Add New Group
              </Button>
            </motion.div>

            {groups.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3 }}
              >
                <Card className="border-2 border-dashed">
                  <CardContent className="py-16 text-center">
                    <p className="text-muted-foreground text-lg font-medium">No groups yet</p>
                    <p className="text-sm text-muted-foreground mt-1">Create groups to organize your tasks</p>
                  </CardContent>
                </Card>
              </motion.div>
            ) : (
              <div className="space-y-3">
                {groups.map((group, index) => (
                  <motion.div
                    key={group.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05, duration: 0.3 }}
                  >
                    <Card className="hover:shadow-md transition-shadow duration-200">
                      <CardContent className="p-5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className={`w-5 h-5 rounded-full ${group.color} shadow-sm ring-2 ring-offset-2 ring-background`} />
                            <div>
                              <h3 className="font-semibold text-base">{group.name}</h3>
                              <p className="text-sm text-muted-foreground">
                                {tasks.filter((t) => t.groupId === group.id).length} task{tasks.filter((t) => t.groupId === group.id).length !== 1 ? 's' : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              variant={group.active ? "default" : "outline"}
                              size="sm"
                              onClick={() => handleToggleGroup(group.id)}
                              className="font-medium"
                            >
                              {group.active ? "Active" : "Inactive"}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="hover:bg-accent"
                              onClick={() => {
                                setEditingGroup(group)
                                setShowGroupDialog(true)
                              }}
                              aria-label={`Edit group ${group.name}`}
                            >
                              <Edit3 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )

      case "settings":
        return (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Account</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      {user?.photoURL && (
                        <img src={user.photoURL} alt={user.displayName || "User"} className="w-12 h-12 rounded-full" />
                      )}
                      <div>
                        <p className="font-medium">{user?.displayName || "User"}</p>
                        <p className="text-sm text-muted-foreground">{user?.email}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={handleSignOut} disabled={isSigningOut}>
                        Sign Out
                      </Button>
                      <Button variant="outline" onClick={handleSignOut} disabled={isSigningOut}>
                        Switch Account
                      </Button>
                    </div>
                  </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Preferences</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <span className="text-sm">Dark Mode</span>
                <Button variant="outline" size="sm" onClick={() => setDarkMode(!darkMode)}>
                  {darkMode ? "On" : "Off"}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Data Management</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full" onClick={handleExportData}>
                  Export Data
                </Button>
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={() => {
                    if (confirm("Are you sure you want to clear all data? This cannot be undone.")) {
                      handleClearData()
                    }
                  }}
                >
                  Clear All Data
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )

      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {dataError && (
        <div role="alert" className="fixed top-3 left-1/2 z-[100] -translate-x-1/2 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 shadow-lg">
          {dataError}
        </div>
      )}
      <div className="hidden lg:flex">
        <aside className="w-64 bg-card border-r min-h-screen fixed left-0 top-0">
          <NavContent />
        </aside>
        <main className="lg:ml-64 flex-1 p-6">
          <div className="max-w-4xl mx-auto space-y-6">
            {renderContent()}
          </div>
        </main>
      </div>

      <div className="lg:hidden">
        <header className="sticky top-0 z-40 bg-background border-b px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img src="/tr4cka-logo.png" alt="tr4cka" className="w-8 h-8 rounded-lg" />
              <h1 className="text-lg font-bold">tr4cka</h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-full hover:bg-muted transition-colors"
              >
                {darkMode ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
              </button>
              <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-64 p-0">
                  <NavContent />
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </header>
        <main className="p-4 pb-24">
          <div className="space-y-6">
            {renderContent()}
          </div>
        </main>

        <nav className="fixed bottom-0 left-0 right-0 bg-card border-t z-40">
          <div className="flex items-center justify-around py-2">
            {navItems.slice(0, 4).map((item) => (
              <Button
                key={item.id}
                variant="ghost"
                size="sm"
                className={`flex flex-col items-center gap-1 h-auto py-2 ${
                  activeTab === item.id ? "text-primary" : "text-muted-foreground"
                }`}
                onClick={() => setActiveTab(item.id)}
              >
                <item.icon className="h-5 w-5" />
                <span className="text-xs">{item.label}</span>
              </Button>
            ))}
          </div>
        </nav>
      </div>

      <Dialog open={showTaskDialog} onOpenChange={setShowTaskDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTask ? "Edit Task" : "Add New Task"}</DialogTitle>
          </DialogHeader>
          <TaskForm
            task={editingTask}
            groups={groups}
            onSubmit={editingTask ? handleUpdateTask : handleAddTask}
            onCancel={() => {
              setShowTaskDialog(false)
              setEditingTask(null)
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={showGroupDialog} onOpenChange={setShowGroupDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingGroup ? "Edit Group" : "Add New Group"}</DialogTitle>
          </DialogHeader>
          <GroupForm
            group={editingGroup}
            onSubmit={handleAddGroup}
            onCancel={() => {
              setShowGroupDialog(false)
              setEditingGroup(null)
            }}
          />
        </DialogContent>
      </Dialog>

    </div>
  )
}

interface TaskFormProps {
  task?: Task | null
  groups: Group[]
  onSubmit: (data: Partial<Task>) => void
  onCancel: () => void
}

const FORM_DEFAULT_GROUPS: Group[] = [
  { id: "1", name: "Health", color: "bg-green-500", active: true, userId: "" },
  { id: "2", name: "Work", color: "bg-blue-500", active: true, userId: "" },
  { id: "3", name: "Personal", color: "bg-purple-500", active: true, userId: "" },
]

function TaskForm({ task, groups, onSubmit, onCancel }: TaskFormProps) {
  const [formData, setFormData] = useState({
    title: task?.title || "",
    description: task?.description || "",
    dueTime: task?.dueTime || "",
    schedule: task?.schedule || (task?.recurring === "weekly" ? "weekly" : "daily") as "daily" | "weekly" | "once",
    groupId: task?.groupId || "",
  })

  const displayGroups = groups.length > 0 ? groups : FORM_DEFAULT_GROUPS

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="title">Task Title</Label>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
          placeholder="Enter task title"
          required
        />
      </div>

      <div>
        <Label htmlFor="description">Description (Optional)</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
          placeholder="Enter task description"
        />
      </div>

      <div>
        <Label htmlFor="dueTime">Due Time (Optional)</Label>
        <Input
          id="dueTime"
          type="time"
          value={formData.dueTime}
          onChange={(e) => setFormData((prev) => ({ ...prev, dueTime: e.target.value }))}
        />
      </div>

      <div>
        <Label htmlFor="schedule">Schedule</Label>
        <Select
          value={formData.schedule}
          onValueChange={(value) => setFormData((prev) => ({ ...prev, schedule: value as "daily" | "weekly" | "once" }))}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="weekly">Weekly</SelectItem>
            <SelectItem value="once">One-off</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label htmlFor="group">Group</Label>
        <Select
          value={formData.groupId || "none"}
          onValueChange={(value) => setFormData((prev) => ({ ...prev, groupId: value === "none" ? "" : value }))}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select a group (optional)" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No Group</SelectItem>
            {displayGroups.map((group) => (
              <SelectItem key={group.id} value={group.id}>
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${group.color}`} />
                  <span>{group.name}</span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="flex-1">
          {task ? "Update" : "Add"} Task
        </Button>
      </div>
    </form>
  )
}

interface GroupFormProps {
  group?: Group | null
  onSubmit: (data: Partial<Group>) => void
  onCancel: () => void
}

function GroupForm({ group, onSubmit, onCancel }: GroupFormProps) {
  const [formData, setFormData] = useState({
    name: group?.name || "",
    color: group?.color || "bg-blue-500",
  })

  const colors = [
    "bg-red-500",
    "bg-orange-500",
    "bg-yellow-500",
    "bg-green-500",
    "bg-blue-500",
    "bg-indigo-500",
    "bg-purple-500",
    "bg-pink-500",
  ]

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="name">Group Name</Label>
        <Input
          id="name"
          value={formData.name}
          onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="Enter group name"
          required
        />
      </div>

      <div>
        <Label>Color</Label>
        <div className="grid grid-cols-4 gap-2 mt-2">
          {colors.map((color) => (
            <button
              key={color}
              type="button"
              className={`w-12 h-12 rounded-lg ${color} ${
                formData.color === color ? "ring-2 ring-offset-2 ring-primary" : ""
              }`}
              onClick={() => setFormData((prev) => ({ ...prev, color }))}
            />
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="flex-1">
          {group ? "Update" : "Add"} Group
        </Button>
      </div>
    </form>
  )
}
