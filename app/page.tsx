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
import { addTask as addTaskAction, removeTask as removeTaskAction, updateTask as updateTaskAction, setTasks, setGroups, addGroup } from "@/store/slices/taskSlice"
import { setShowLoginPrompt, enableGuestMode, clearUser } from "@/store/slices/authSlice"
import { setHistoricalData } from "@/store/slices/analyticsSlice"
import { FullCalendar } from "@/components/FullCalendar"
import { ProductivityGraph } from "@/components/ProductivityGraph"
import { LoginPromptModal } from "@/components/LoginPromptModal"
import { createTask, toggleTask as toggleTaskRemote, deleteTask as deleteTaskRemote, subscribeToUserTasks } from "@/lib/services/taskService"
import { saveDailyProgress, fetchDailyProgressRange } from "@/lib/services/analyticsService"
import { checkAndResetDailyTasks, resetGuestTasks } from "@/lib/services/taskResetService"
import { signOutUser } from "@/lib/firebase/authService"
import {
  getGuestId,
  getGuestTasks,
  setGuestTasks,
  addGuestTask,
  updateGuestTask,
  deleteGuestTask,
  getGuestGroups,
  setGuestGroups,
  shouldPromptLogin,
  incrementTasksCreated,
  getTasksCreatedCount,
} from "@/lib/services/guestService"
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
  const { user, isAuthenticated, isGuest, showLoginPrompt } = useAppSelector((state) => state.auth)
  const { tasks, groups } = useAppSelector((state) => state.tasks)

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
    if (isAuthenticated && user?.uid) {
      checkAndResetDailyTasks(user.uid).then((result) => {
        if (result.reset) {
          console.log(`Daily reset: ${result.count} recurring tasks reset`)
        }
      })

      const unsubscribe = subscribeToUserTasks(user.uid)
      
      fetchDailyProgressRange(
        user.uid,
        new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        new Date().toISOString().split("T")[0]
      ).then((data) => {
        dispatch(setHistoricalData(data))
      })

      return () => unsubscribe()
    } else if (isGuest) {
      const resetResult = resetGuestTasks()
      if (resetResult.count > 0) {
        console.log(`Daily reset: ${resetResult.count} recurring tasks reset`)
      }
      
      const guestTasks = getGuestTasks()
      let guestGroups = getGuestGroups()
      
      if (guestGroups.length === 0) {
        guestGroups = defaultGroups
        setGuestGroups(defaultGroups)
      }
      
      dispatch(setTasks(guestTasks.map(t => ({ ...t, userId: getGuestId() }))))
      dispatch(setGroups(guestGroups))
    }
  }, [isAuthenticated, isGuest, user?.uid, dispatch])

  const handleSignOut = async () => {
    setIsSigningOut(true)
    try {
      if (isAuthenticated) {
        await signOutUser()
      }
      dispatch(clearUser())
      router.push("/login")
    } catch (error) {
      console.error("Sign out failed:", error)
    } finally {
      setIsSigningOut(false)
    }
  }

  const handleToggleTask = async (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return

    const newCompleted = !task.completed

    if (isGuest) {
      updateGuestTask(taskId, {
        completed: newCompleted,
        completedAt: newCompleted ? Date.now() : undefined,
        lastCompletedDate: newCompleted ? new Date().toISOString() : null,
      })
      dispatch(updateTaskAction({ 
        id: taskId, 
        completed: newCompleted,
        completedAt: newCompleted ? Date.now() : undefined,
        lastCompletedDate: newCompleted ? new Date().toISOString() : null,
      }))
    } else if (isAuthenticated) {
      await toggleTaskRemote(taskId, newCompleted)
      dispatch(updateTaskAction({ 
        id: taskId, 
        completed: newCompleted,
        completedAt: newCompleted ? Date.now() : undefined,
        lastCompletedDate: newCompleted ? new Date().toISOString() : null,
      }))
    }

    if (user?.uid) {
      const currentTasks = tasks.map(t => t.id === taskId ? { ...t, completed: newCompleted } : t)
      const totalTasks = currentTasks.length
      const completedTasks = currentTasks.filter((t) => t.completed).length
      const today = new Date().toISOString().split("T")[0]
      saveDailyProgress(user.uid, today, totalTasks, completedTasks).catch(() => {})
    }
  }

  const handleDeleteTask = async (taskId: string) => {
    if (isGuest) {
      deleteGuestTask(taskId)
      dispatch(removeTaskAction(taskId))
    } else if (isAuthenticated) {
      await deleteTaskRemote(taskId)
      dispatch(removeTaskAction(taskId))
    }
  }

  const handleAddTask = async (taskData: Partial<Task>) => {
    const newTask: Task = {
      id: uuidv4(),
      title: taskData.title || "",
      description: taskData.description,
      completed: false,
      dueTime: taskData.dueTime,
      recurring: taskData.recurring || "none",
      groupId: taskData.groupId,
      createdAt: Date.now(),
      userId: isGuest ? getGuestId() : user?.uid || "",
      isGuest,
    }

    if (isGuest) {
      addGuestTask(newTask)
      dispatch(addTaskAction(newTask))
      incrementTasksCreated()
      
      if (shouldPromptLogin() && !showLoginPrompt) {
        dispatch(setShowLoginPrompt(true))
      }
    } else if (isAuthenticated && user?.uid) {
      const input: CreateTaskInput = {
        title: taskData.title || "",
        userId: user.uid,
        description: taskData.description,
        recurring: taskData.recurring,
        groupId: taskData.groupId,
        dueTime: taskData.dueTime,
      }
      await createTask(input)
    }

    setShowTaskDialog(false)
    setEditingTask(null)
  }

  const handleUpdateTask = async (taskData: Partial<Task>) => {
    if (!editingTask) return

    if (isGuest) {
      updateGuestTask(editingTask.id, taskData)
      dispatch(updateTaskAction({ id: editingTask.id, ...taskData }))
    } else if (isAuthenticated) {
      await toggleTaskRemote(editingTask.id, taskData.completed ?? editingTask.completed)
      dispatch(updateTaskAction({ id: editingTask.id, ...taskData }))
    }

    setShowTaskDialog(false)
    setEditingTask(null)
  }

  const handleAddGroup = (groupData: Partial<Group>) => {
    const newGroup: Group = {
      id: uuidv4(),
      name: groupData.name || "",
      color: groupData.color || "bg-gray-500",
      active: true,
      userId: isGuest ? getGuestId() : user?.uid || "",
    }

    if (isGuest) {
      const updatedGroups = [...getGuestGroups(), newGroup]
      setGuestGroups(updatedGroups)
      dispatch(setGroups(updatedGroups))
    } else {
      dispatch(addGroup(newGroup))
    }

    setShowGroupDialog(false)
    setEditingGroup(null)
  }

  const handleToggleGroup = (groupId: string) => {
    if (isGuest) {
      const updatedGroups = getGuestGroups().map((g) =>
        g.id === groupId ? { ...g, active: !g.active } : g
      )
      setGuestGroups(updatedGroups)
      dispatch(setGroups(updatedGroups))
    } else {
      dispatch({ type: "tasks/toggleGroupActive", payload: groupId })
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
    if (isGuest) {
      localStorage.clear()
    }
    dispatch(setTasks([]))
    dispatch(setGroups(defaultGroups))
  }

  const filteredTasks = tasks.filter((t) => {
    const group = groups.find((g) => g.id === t.groupId)
    return group?.active !== false
  })

  const completedToday = filteredTasks.filter((task) => task.completed).length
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
            {isGuest && (
              <span className="text-xs text-muted-foreground">Guest Mode</span>
            )}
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
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Today's Progress</span>
                  <span className={`text-2xl font-bold ${getProgressColorText(todayProgress)}`}>
                    {Math.round(todayProgress)}%
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Progress value={todayProgress} className="h-3" />
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>
                      {completedToday} of {filteredTasks.length} tasks completed
                    </span>
                    <span>{filteredTasks.length - completedToday} remaining</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Button
              onClick={() => {
                setEditingTask(null)
                setShowTaskDialog(true)
              }}
              className="w-full"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add New Task
            </Button>

            <div className="space-y-3">
              {filteredTasks.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <CheckCircle2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="font-medium mb-2">No tasks yet</h3>
                    <p className="text-sm text-muted-foreground">
                      Create your first task to start tracking your progress
                    </p>
                  </CardContent>
                </Card>
              ) : (
                filteredTasks.map((task) => {
                  const group = groups.find((g) => g.id === task.groupId)
                  return (
                    <motion.div
                      key={task.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                    >
                      <Card className={`transition-all ${task.completed ? "opacity-60" : ""}`}>
                        <CardContent className="p-4 cursor-pointer" onClick={() => handleToggleTask(task.id)}>
                          <div className="flex items-start gap-3">
                            <div className="flex-shrink-0 mt-0.5">
                              {task.completed ? (
                                <CheckCircle2 className="h-6 w-6 text-green-500" />
                              ) : (
                                <Circle className="h-6 w-6" />
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className={`font-medium ${task.completed ? "line-through" : ""}`}>
                                  {task.title}
                                </h3>
                                {group && (
                                  <Badge variant="secondary" className={`${group.color} text-white`}>
                                    {group.name}
                                  </Badge>
                                )}
                              </div>

                              {task.description && (
                                <p className="text-sm text-muted-foreground mt-1">{task.description}</p>
                              )}

                              <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                                {task.dueTime && (
                                  <div className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    <span>{task.dueTime}</span>
                                  </div>
                                )}
                                {task.recurring !== "none" && (
                                  <div className="flex items-center gap-1">
                                    <Repeat className="h-3 w-3" />
                                    <span className="capitalize">{task.recurring}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingTask(task)
                                  setShowTaskDialog(true)
                                }}
                              >
                                <Edit3 className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteTask(task.id)}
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
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <Button
              onClick={() => {
                setEditingGroup(null)
                setShowGroupDialog(true)
              }}
              className="w-full"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add New Group
            </Button>

            {groups.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">No groups yet</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {groups.map((group) => (
                  <Card key={group.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-4 h-4 rounded-full ${group.color}`} />
                          <div>
                            <h3 className="font-medium">{group.name}</h3>
                            <p className="text-sm text-muted-foreground">
                              {tasks.filter((t) => t.groupId === group.id).length} tasks
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleGroup(group.id)}
                          >
                            {group.active ? "Active" : "Inactive"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingGroup(group)
                              setShowGroupDialog(true)
                            }}
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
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
                {isAuthenticated ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      {user?.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName || "User"}
                          className="w-16 h-16 rounded-full"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-2xl font-bold text-primary">
                            {user?.displayName?.charAt(0) || user?.email?.charAt(0) || "U"}
                          </span>
                        </div>
                      )}
                      <div>
                        <p className="font-semibold text-lg">{user?.displayName || "User"}</p>
                        <p className="text-sm text-muted-foreground">{user?.email}</p>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={handleSignOut}
                        disabled={isSigningOut}
                      >
                        {isSigningOut ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <LogOut className="mr-2 h-4 w-4" />
                        )}
                        Sign Out
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                        <span className="text-2xl font-bold text-muted-foreground">G</span>
                      </div>
                      <div>
                        <p className="font-semibold text-lg">Guest Mode</p>
                        <p className="text-sm text-muted-foreground">Sign in to sync your tasks</p>
                      </div>
                    </div>
                    <Button
                      className="w-full"
                      onClick={() => router.push("/login")}
                    >
                      Sign In with Google
                    </Button>
                  </div>
                )}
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
              {isGuest && (
                <Badge variant="secondary" className="text-xs">Guest</Badge>
              )}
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

      <LoginPromptModal />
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
    recurring: task?.recurring || "none" as const,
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
        <Label htmlFor="recurring">Recurring</Label>
        <Select
          value={formData.recurring}
          onValueChange={(value) => setFormData((prev) => ({ ...prev, recurring: value as "none" | "daily" | "weekly" | "custom" }))}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">One-time</SelectItem>
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="weekly">Weekly</SelectItem>
            <SelectItem value="custom">Custom</SelectItem>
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
