"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Download, Moon, Sun, Trash2 } from "lucide-react"
import { v4 as uuidv4 } from "uuid"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { addGroup, updateGroup as updateGroupState, clearTasks, setError } from "@/store/slices/taskSlice"
import { clearUser } from "@/store/slices/authSlice"
import { signOutUser } from "@/lib/firebase/authService"
import { createGroup, updateGroup } from "@/lib/firebase/groupService"
import { deleteAllUserData } from "@/lib/firebase/taskService"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { Group } from "@/types"
import { downloadIcs, taskToCalendarEvent } from "@/lib/calendar"

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export default function SettingsPage() {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const { user } = useAppSelector((state) => state.auth)
  const { groups, tasks } = useAppSelector((state) => state.tasks)
  const [editing, setEditing] = useState<Group | null>(null)
  const [name, setName] = useState("")
  const [open, setOpen] = useState(false)
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"))
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState(false)
  const [isIos, setIsIos] = useState(false)
  const [installInstructions, setInstallInstructions] = useState("")
  const [selectTasksOpen, setSelectTasksOpen] = useState(false)
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([])

  const exportableTasks = tasks.filter((task) => task.schedule !== "once" || !task.completedOn)
  const allTasksSelected = exportableTasks.length > 0 && exportableTasks.every((task) => selectedTaskIds.includes(task.id))

  useEffect(() => {
    const exportableIds = new Set(
      tasks
        .filter((task) => task.schedule !== "once" || !task.completedOn)
        .map((task) => task.id),
    )
    setSelectedTaskIds((selectedIds) => selectedIds.filter((id) => exportableIds.has(id)))
  }, [tasks])

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
    const iosStandalone = "standalone" in window.navigator && (window.navigator as Navigator & { standalone?: boolean }).standalone
    setIsInstalled(standalone || Boolean(iosStandalone))
    setIsIos(/iPad|iPhone|iPod/.test(window.navigator.userAgent))

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    const onAppInstalled = () => {
      setIsInstalled(true)
      setInstallPrompt(null)
      setInstallInstructions("")
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt)
    window.addEventListener("appinstalled", onAppInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt)
      window.removeEventListener("appinstalled", onAppInstalled)
    }
  }, [])

  const openForm = (group?: Group) => {
    setEditing(group || null)
    setName(group?.name || "")
    setOpen(true)
  }

  const saveGroup = () => {
    if (!user?.uid || !name.trim()) return
    if (editing) {
      const next = { ...editing, name: name.trim() }
      dispatch(updateGroupState(next))
      void updateGroup(next).catch((error) => dispatch(setError(`Could not update group: ${error.message}`)))
    } else {
      const next: Group = { id: uuidv4(), name: name.trim(), color: "bg-neutral-500", active: true, userId: user.uid }
      dispatch(addGroup(next))
      void createGroup(next).catch((error) => dispatch(setError(`Could not create group: ${error.message}`)))
    }
    setOpen(false)
  }

  const toggleGroup = (group: Group) => {
    const next = { ...group, active: !group.active }
    dispatch(updateGroupState(next))
    void updateGroup(next).catch((error) => dispatch(setError(`Could not update group: ${error.message}`)))
  }

  const toggleTheme = () => {
    setDark((current) => {
      const next = !current
      document.documentElement.classList.toggle("dark", next)
      localStorage.setItem("tr4cka-theme", next ? "dark" : "light")
      return next
    })
  }

  const clearData = () => {
    if (!user?.uid) return
    if (!window.confirm("Clear all tasks, groups and daily progress? This cannot be undone.")) return
    void deleteAllUserData(user.uid)
      .then(() => dispatch(clearTasks()))
      .catch((error) => dispatch(setError(`Could not clear data: ${error.message}`)))
  }

  const signOut = async () => {
    try {
      await signOutUser()
      dispatch(clearUser())
      dispatch(clearTasks())
      router.replace("/login")
    } catch (error) {
      dispatch(setError(`Could not sign out: ${error instanceof Error ? error.message : String(error)}`))
    }
  }

  const installApp = async () => {
    if (isInstalled) return
    if (installPrompt) {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      if (choice.outcome === "accepted") setIsInstalled(true)
      setInstallPrompt(null)
      return
    }
    if (isIos) {
      setInstallInstructions("Tap the Share button in Safari, then choose “Add to Home Screen”.")
    } else {
      setInstallInstructions("Open your browser menu and choose “Add to Home screen” or “Install app”.")
    }
  }

  const toggleTaskSelection = (taskId: string, checked: boolean) => {
    setSelectedTaskIds((current) =>
      checked ? [...current, taskId].filter((id, index, ids) => ids.indexOf(id) === index) : current.filter((id) => id !== taskId),
    )
  }

  const toggleAllTasks = (checked: boolean) => {
    setSelectedTaskIds(checked ? exportableTasks.map((task) => task.id) : [])
  }

  const exportSelectedTasks = () => {
    const selectedTasks = exportableTasks.filter((task) => selectedTaskIds.includes(task.id))
    if (selectedTasks.length === 0) return
    const events = selectedTasks.map((task) => taskToCalendarEvent(task, "start"))
    downloadIcs("tr4cka-selected-tasks.ics", events)
    setSelectTasksOpen(false)
  }

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm text-muted-foreground">Account and data</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Settings</h1>
      </header>

      <section className="rounded-[16px] border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Account</h2>
        <p className="mt-1 text-sm text-muted-foreground">{user?.email || "Signed in"}</p>
        <Button variant="outline" className="mt-4" onClick={() => void signOut()}>Sign out</Button>
      </section>

      <section className="rounded-[16px] border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Appearance</h2>
          <button type="button" onClick={toggleTheme} className="flex h-10 items-center gap-2 rounded-[12px] border border-border px-3 text-sm" aria-label={dark ? "Use light theme" : "Use dark theme"}>
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {dark ? "Light" : "Dark"}
          </button>
        </div>
      </section>

      <section className="rounded-[16px] border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Home screen app</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {isInstalled ? "tr4cka is installed and ready from your home screen." : "Add tr4cka to your phone for quick, app-like access."}
        </p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => void installApp()}
          disabled={isInstalled}
        >
          <Download className="h-4 w-4" />
          {isInstalled ? "App installed" : "Add to home screen"}
        </Button>
        {installInstructions && (
          <p className="mt-3 text-sm text-muted-foreground" role="status">{installInstructions}</p>
        )}
      </section>

      <section className="rounded-[16px] border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Groups</h2>
          <Button size="sm" onClick={() => openForm()}>Add group</Button>
        </div>
        {groups.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No groups yet.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {groups.map((group) => (
              <div key={group.id} className="flex items-center justify-between rounded-[12px] border border-border px-3 py-3">
                <button type="button" onClick={() => openForm(group)} className="text-left text-sm font-medium" aria-label={`Edit ${group.name}`}>{group.name}</button>
                <button type="button" onClick={() => toggleGroup(group)} className={`rounded-full border px-3 py-1 text-xs ${group.active ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`} aria-label={`${group.active ? "Deactivate" : "Activate"} ${group.name}`}>
                  {group.active ? "Active" : "Inactive"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-[16px] border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Calendar export</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Preferred calendar: {typeof window !== "undefined" ? (localStorage.getItem("tr4cka-calendar-provider") || "Google Calendar") : "Google Calendar"}
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            onClick={() => {
              const events = exportableTasks.map((task) => taskToCalendarEvent(task, "start"))
              downloadIcs("tr4cka-tasks.ics", events)
            }}
            disabled={exportableTasks.length === 0}
          >
            Export all tasks to calendar
          </Button>
          <Button
            variant="outline"
            onClick={() => setSelectTasksOpen(true)}
            disabled={exportableTasks.length === 0}
          >
            Export selected tasks
          </Button>
        </div>
        <div className="mt-4 space-y-2 text-sm text-muted-foreground">
          <p><strong className="text-foreground">Apple Calendar:</strong> Open the downloaded file and choose Import.</p>
          <p><strong className="text-foreground">Google Calendar:</strong> Open Settings → Import & export → Import, then select the file.</p>
          <p><strong className="text-foreground">Outlook:</strong> Open Add calendar → Upload from file, then select the file.</p>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Later edits or deletions in tr4cka do not change the calendar. Ticking a calendar event does not tick the task.
        </p>
      </section>

      <section className="rounded-[16px] border border-destructive/30 bg-card p-5">
        <div className="flex items-start gap-3">
          <Trash2 className="mt-0.5 h-5 w-5 text-destructive" />
          <div>
            <h2 className="text-base font-semibold">Clear all data</h2>
            <p className="mt-1 text-sm text-muted-foreground">Delete your tasks, groups and day records.</p>
            <Button variant="outline" className="mt-4 text-destructive" onClick={clearData}>Clear data</Button>
          </div>
        </div>
      </section>

      <Dialog open={selectTasksOpen} onOpenChange={setSelectTasksOpen}>
        <DialogContent className="rounded-[16px]">
          <DialogHeader>
            <DialogTitle>Select tasks to export</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="flex items-center gap-3 rounded-[12px] border border-border px-3 py-3 text-sm font-medium">
              <Checkbox
                checked={allTasksSelected}
                onCheckedChange={(checked) => toggleAllTasks(checked === true)}
                aria-label="Select all tasks"
              />
              Select all
              <span className="ml-auto text-xs font-normal text-muted-foreground">
                {selectedTaskIds.length}/{exportableTasks.length}
              </span>
            </label>
            <div className="max-h-[45dvh] space-y-2 overflow-y-auto">
              {exportableTasks.map((task) => (
                <label key={task.id} className="flex cursor-pointer items-center gap-3 rounded-[12px] border border-border px-3 py-3">
                  <Checkbox
                    checked={selectedTaskIds.includes(task.id)}
                    onCheckedChange={(checked) => toggleTaskSelection(task.id, checked === true)}
                    aria-label={`Select ${task.title}`}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{task.title}</span>
                    {task.description && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{task.description}</span>}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setSelectTasksOpen(false)}>Cancel</Button>
            <Button onClick={exportSelectedTasks} disabled={selectedTaskIds.length === 0}>
              Export {selectedTaskIds.length || ""} {selectedTaskIds.length === 1 ? "task" : "tasks"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-[16px]">
          <DialogHeader><DialogTitle>{editing ? "Edit group" : "Add group"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="group-name" className="text-sm font-medium">Name</label>
              <Input id="group-name" value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>Cancel</Button>
              <Button className="flex-1" onClick={saveGroup}>{editing ? "Save" : "Add"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
