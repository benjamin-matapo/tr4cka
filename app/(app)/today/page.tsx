"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CalendarPlus, Check, MoreHorizontal, Pencil, RotateCcw, Trash2 } from "lucide-react"
import { format, subDays } from "date-fns"
import { motion } from "framer-motion"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { useToday } from "@/hooks/useToday"
import { toDateKey } from "@/lib/dates"
import { tasksForDate } from "@/lib/progress"
import { scoreColour, scoreTextColour } from "@/lib/design"
import { toggleTaskAction, createTaskAction, updateTaskAction, deleteTaskAction } from "@/store/slices/taskActions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Task } from "@/types"
import {
  downloadIcs,
  googleCalendarUrl,
  outlookCalendarUrl,
  outlookWorkCalendarUrl,
  taskToCalendarEvent,
  type CalendarProvider,
  type CalendarReminder,
} from "@/lib/calendar"

function Ring({ rate, done, total }: { rate: number | null; done: number; total: number }) {
  const colour = scoreColour(rate)
  const circumference = 2 * Math.PI * 82
  const progress = rate === null ? 0 : (rate / 100) * circumference
  return (
    <div className="relative mx-auto h-52 w-52" role="img" aria-label={`${done} of ${total} tasks done`}>
      <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="90" cy="90" r="82" fill="none" stroke="hsl(var(--border))" strokeWidth="10" />
        <circle cx="90" cy="90" r="82" fill="none" stroke={colour} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${progress} ${circumference - progress}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono tabular-nums text-4xl font-semibold">{rate === null ? "—" : `${rate}%`}</span>
        <span className="mt-1 text-sm text-muted-foreground">{done} of {total} done</span>
      </div>
    </div>
  )
}

interface TaskFormProps {
  task: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: { title: string; description: string; dueTime: string; schedule: "daily" | "weekly" | "once" | "custom"; groupId: string; recurrenceDays: number[]; recurrenceDates: string[] }) => void
}

function TaskForm({ task, open, onOpenChange, onSubmit }: TaskFormProps) {
  const { groups } = useAppSelector((state) => state.tasks)
  const [values, setValues] = useState({
    title: task?.title || "",
    description: task?.description || "",
    dueTime: task?.dueTime || "",
    schedule: task?.schedule || (task?.recurring === "weekly" ? "weekly" : "daily"),
    groupId: task?.groupId || "",
    recurrenceDays: task?.recurrenceDays || [],
    recurrenceDates: task?.recurrenceDates || [],
  })
  const [customMode, setCustomMode] = useState<"weekdays" | "dates">(
    task?.recurrenceDates?.length ? "dates" : "weekdays",
  )
  const [customDate, setCustomDate] = useState("")

  useEffect(() => {
    setValues({
      title: task?.title || "",
      description: task?.description || "",
      dueTime: task?.dueTime || "",
      schedule: task?.schedule || (task?.recurring === "weekly" ? "weekly" : "daily"),
      groupId: task?.groupId || "",
      recurrenceDays: task?.recurrenceDays || [],
      recurrenceDates: task?.recurrenceDates || [],
    })
    setCustomMode(task?.recurrenceDates?.length ? "dates" : "weekdays")
    setCustomDate("")
  }, [task])

  const form = (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (values.schedule === "custom") {
          if (customMode === "weekdays" && values.recurrenceDays.length === 0) return
          if (customMode === "dates" && values.recurrenceDates.length === 0) return
        }
        onSubmit({
          ...values,
          recurrenceDays: values.schedule === "custom" && customMode === "weekdays" ? values.recurrenceDays : [],
          recurrenceDates: values.schedule === "custom" && customMode === "dates" ? values.recurrenceDates : [],
        })
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="task-title">Title</Label>
        <Input id="task-title" value={values.title} onChange={(event) => setValues((current) => ({ ...current, title: event.target.value }))} required />
      </div>
      {values.schedule === "custom" && (
        <div className="space-y-3 rounded-[12px] border border-border p-3">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={customMode === "weekdays" ? "default" : "outline"} onClick={() => setCustomMode("weekdays")}>
              Weekdays
            </Button>
            <Button type="button" size="sm" variant={customMode === "dates" ? "default" : "outline"} onClick={() => setCustomMode("dates")}>
              Specific dates
            </Button>
          </div>
          {customMode === "weekdays" ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label, day) => (
                <label key={label} className="flex items-center gap-2 rounded-[10px] border border-border px-3 py-2 text-sm">
                  <Checkbox
                    checked={values.recurrenceDays.includes(day)}
                    onCheckedChange={(checked) => setValues((current) => ({
                      ...current,
                      recurrenceDays: checked === true
                        ? [...current.recurrenceDays, day].filter((value, index, array) => array.indexOf(value) === index)
                        : current.recurrenceDays.filter((value) => value !== day),
                    }))}
                    aria-label={`Repeat on ${label}`}
                  />
                  {label}
                </label>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input
                  aria-label="Custom recurrence date"
                  type="date"
                  value={customDate}
                  onChange={(event) => setCustomDate(event.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={!customDate}
                  onClick={() => {
                    setValues((current) => ({
                      ...current,
                      recurrenceDates: [...current.recurrenceDates, customDate]
                        .filter((value, index, array) => array.indexOf(value) === index)
                        .sort(),
                    }))
                    setCustomDate("")
                  }}
                >
                  Add
                </Button>
              </div>
              {values.recurrenceDates.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {values.recurrenceDates.map((date) => (
                    <button
                      type="button"
                      key={date}
                      onClick={() => setValues((current) => ({
                        ...current,
                        recurrenceDates: current.recurrenceDates.filter((value) => value !== date),
                      }))}
                      className="rounded-full border border-border px-3 py-1 text-xs"
                      aria-label={`Remove ${date}`}
                    >
                      {format(new Date(`${date}T00:00:00`), "d MMM yyyy")} ×
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="task-description">Description</Label>
        <Textarea id="task-description" value={values.description} onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))} />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="task-time">Due time</Label>
          <Input id="task-time" type="time" value={values.dueTime} onChange={(event) => setValues((current) => ({ ...current, dueTime: event.target.value }))} />
        </div>
        <div className="space-y-2">
          <Label>Schedule</Label>
          <Select value={values.schedule} onValueChange={(value) => setValues((current) => ({ ...current, schedule: value as "daily" | "weekly" | "once" | "custom" }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
              <SelectItem value="custom">Certain days</SelectItem>
              <SelectItem value="once">One-off</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Group</Label>
        <Select value={values.groupId || "none"} onValueChange={(value) => setValues((current) => ({ ...current, groupId: value === "none" ? "" : value }))}>
          <SelectTrigger><SelectValue placeholder="No group" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No group</SelectItem>
            {groups.map((group) => <SelectItem key={group.id} value={group.id}>{group.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="flex gap-3 pt-2">
        <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button type="submit" className="flex-1">{task ? "Save" : "Add task"}</Button>
      </div>
    </form>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{task ? "Edit task" : "Add task"}</DialogTitle></DialogHeader>
        {form}
      </DialogContent>
    </Dialog>
  )
}

export default function TodayPage() {
  const dispatch = useAppDispatch()
  const searchParams = useSearchParams()
  const today = useToday()
  const { tasks, groups, tasksLoaded } = useAppSelector((state) => state.tasks)
  const { user } = useAppSelector((state) => state.auth)
  const { historicalData } = useAppSelector((state) => state.analytics)
  const todayKey = toDateKey(today)
  const [formOpen, setFormOpen] = useState(searchParams.get("add") === "1")
  const [editing, setEditing] = useState<Task | null>(null)
  const [groupFilter, setGroupFilter] = useState("")
  const [undo, setUndo] = useState<{ taskId: string; done: boolean } | null>(null)
  const [exportTask, setExportTask] = useState<Task | null>(null)
  const [exportProvider, setExportProvider] = useState<CalendarProvider>(() =>
    typeof window === "undefined"
      ? "google"
      : (localStorage.getItem("tr4cka-calendar-provider") as CalendarProvider) || "google",
  )
  const [exportReminder, setExportReminder] = useState<CalendarReminder>("start")

  useEffect(() => setFormOpen(searchParams.get("add") === "1"), [searchParams])
  useEffect(() => {
    if (!undo) return
    const timeout = window.setTimeout(() => setUndo(null), 5000)
    return () => window.clearTimeout(timeout)
  }, [undo])

  const scheduled = useMemo(() => {
    const all = tasksForDate(tasks, today)
    return groupFilter ? all.filter((task) => task.groupId === groupFilter) : all
  }, [tasks, today, groupFilter])
  const record = historicalData.find((item) => item.date === todayKey)
  const done = scheduled.filter((task) => record?.items?.[task.id]?.done).length
  const rate = scheduled.length === 0 ? null : Math.round((done / scheduled.length) * 100)

  const toggle = (task: Task) => {
    const isDone = record?.items?.[task.id]?.done === true
    setUndo({ taskId: task.id, done: isDone })
    void dispatch(toggleTaskAction(task.id, !isDone, user?.uid, todayKey))
  }

  const submitTask = async (values: { title: string; description: string; dueTime: string; schedule: "daily" | "weekly" | "once" | "custom"; groupId: string; recurrenceDays: number[]; recurrenceDates: string[] }) => {
    if (!user?.uid) return
    if (editing) {
      void dispatch(updateTaskAction(editing.id, { ...values, schedule: values.schedule, startDate: editing.startDate }, user.uid))
    } else {
      const id = await dispatch(createTaskAction({ ...values, uid: user.uid, startDate: today.getTime(), schedule: values.schedule }))
      setExportTask({
        id: typeof id === "string" ? id : `tr4cka-${Date.now()}`,
        title: values.title,
        description: values.description,
        dueTime: values.dueTime || undefined,
        schedule: values.schedule,
        startDate: today.getTime(),
        createdAt: today.getTime(),
        completed: false,
        groupId: values.groupId || undefined,
        recurrenceDays: values.recurrenceDays,
        recurrenceDates: values.recurrenceDates,
        userId: user.uid,
      })
    }
    setFormOpen(false)
    setEditing(null)
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium text-muted-foreground">{format(today, "EEEE")}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{format(today, "d MMMM yyyy")}</h1>
      </header>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2" aria-label="Seven-day score strip">
        {Array.from({ length: 7 }, (_, index) => subDays(today, 6 - index)).map((date) => {
          const key = toDateKey(date)
          const dayRecord = historicalData.find((item) => item.date === key)
          const dayRate = dayRecord && dayRecord.totalTasks > 0 ? dayRecord.completionRate : null
          const selected = key === todayKey
          return (
            <div
              key={key}
              className={`flex min-h-[64px] flex-col items-center justify-center rounded-[12px] border text-[10px] sm:text-xs ${dayRate === null ? "text-foreground" : ""} ${selected ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : "border-border"}`}
              style={dayRate === null
                ? { backgroundColor: "hsl(var(--muted))" }
                : { backgroundColor: scoreColour(dayRate), color: scoreTextColour(dayRate) }}
              aria-label={`${format(date, "d MMMM")}: ${dayRate === null ? "no data" : `${dayRate}%`}`}
            >
              <span className="font-medium">{format(date, "EEE").slice(0, 2)}</span>
              <span className="font-mono tabular-nums text-sm font-semibold">{dayRate === null ? "—" : `${dayRate}%`}</span>
            </div>
          )
        })}
      </div>

      <section className="rounded-[16px] border border-border bg-card p-5 sm:p-7">
        <Ring rate={rate} done={done} total={scheduled.length} />
      </section>

      {groups.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Filter tasks by group">
          <button type="button" onClick={() => setGroupFilter("")} className={`h-9 shrink-0 rounded-full border px-3 text-sm ${groupFilter === "" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>All</button>
          {groups.filter((group) => group.active).map((group) => (
            <button type="button" key={group.id} onClick={() => setGroupFilter(group.id)} className={`h-9 shrink-0 rounded-full border px-3 text-sm ${groupFilter === group.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>
              {group.name}
            </button>
          ))}
        </div>
      )}

      {!tasksLoaded ? (
        <div className="space-y-2" aria-label="Loading tasks">
          {[1, 2, 3].map((item) => <div key={item} className="h-[68px] animate-pulse rounded-[16px] border border-border bg-muted" />)}
        </div>
      ) : scheduled.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-border px-6 py-12 text-center">
          <p className="font-medium">No tasks scheduled</p>
          <p className="mt-1 text-sm text-muted-foreground">Add a task for today or choose another group.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {scheduled.map((task) => {
            const isDone = record?.items?.[task.id]?.done === true
            const group = groups.find((item) => item.id === task.groupId)
            return (
              <motion.div layout key={task.id} className="flex min-h-[68px] items-center gap-1 rounded-[16px] border border-border bg-card px-2 py-2 sm:px-3">
                <button
                  type="button"
                  onClick={() => toggle(task)}
                  className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 rounded-[12px] text-left"
                  aria-label={`${task.title}, ${isDone ? "completed" : "not completed"}`}
                  aria-pressed={isDone}
                >
                  <motion.span
                    initial={false}
                    animate={isDone ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                    transition={{ duration: 0.22 }}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${isDone ? "border-[#2F9E62] bg-[#2F9E62] text-white" : "border-muted-foreground/70 bg-background text-muted-foreground/35"}`}
                    aria-hidden="true"
                  >
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                  </motion.span>
                  <span className="min-w-0">
                    <span className={`block truncate text-sm font-medium ${isDone ? "text-muted-foreground line-through" : ""}`}>{task.title}</span>
                    <span className="mt-1 flex gap-2 text-xs text-muted-foreground">
                      {group && <span className="truncate">{group.name}</span>}
                      {task.dueTime && <span>{task.dueTime}</span>}
                      <span className="capitalize">{task.schedule === "once" ? "One-off" : task.schedule}</span>
                    </span>
                  </span>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`More actions for ${task.title}`}>
                      <MoreHorizontal className="h-5 w-5" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-36">
                    <DropdownMenuItem onSelect={() => { setEditing(task); setFormOpen(true) }}>
                      <Pencil className="h-4 w-4" /> Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setExportTask(task)}>
                      <CalendarPlus className="h-4 w-4" /> Add to calendar
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onSelect={() => {
                        if (window.confirm(`Delete "${task.title}"?`)) {
                          void dispatch(deleteTaskAction(task.id, user?.uid))
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </motion.div>
            )
          })}
        </div>
      )}

      {undo && (
        <div role="status" className="fixed bottom-[calc(92px+env(safe-area-inset-bottom))] left-1/2 z-[80] flex -translate-x-1/2 items-center gap-3 rounded-[16px] border border-border bg-card px-4 py-3 text-sm shadow-sm lg:bottom-6">
          <span>{undo.done ? "Marked undone" : "Task completed"}</span>
          <button type="button" onClick={() => { void dispatch(toggleTaskAction(undo.taskId, undo.done, user?.uid, todayKey)); setUndo(null) }} className="flex items-center gap-1 font-semibold">
            <RotateCcw className="h-4 w-4" /> Undo
          </button>
        </div>
      )}

      <Dialog open={exportTask !== null} onOpenChange={(open) => { if (!open) setExportTask(null) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add to calendar</DialogTitle></DialogHeader>
          {exportTask && (
            <div className="space-y-4">
              {exportTask.calendarAddedAt && (
                <div className="rounded-[12px] border border-border bg-muted p-3 text-sm">
                  This task was already added on {format(new Date(exportTask.calendarAddedAt), "d MMMM yyyy")}. Adding it again may create a duplicate.
                </div>
              )}
              <div className="space-y-2">
                <Label>Calendar</Label>
                <Select value={exportProvider} onValueChange={(value) => setExportProvider(value as CalendarProvider)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="google">Google Calendar</SelectItem>
                    <SelectItem value="apple">Apple Calendar</SelectItem>
                    <SelectItem value="outlook">Outlook.com</SelectItem>
                    <SelectItem value="outlook-work">Outlook for work or school</SelectItem>
                    <SelectItem value="other">Other (.ics)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Reminder</Label>
                <Select value={exportReminder} onValueChange={(value) => setExportReminder(value as CalendarReminder)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="start">At start time</SelectItem>
                    <SelectItem value="10">10 minutes before</SelectItem>
                    <SelectItem value="30">30 minutes before</SelectItem>
                    <SelectItem value="none">None</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {exportProvider === "google" && (
                <p className="text-xs text-muted-foreground">Google Calendar may use your own default notification instead of this choice.</p>
              )}
              {(exportProvider === "outlook" || exportProvider === "outlook-work") && exportTask.schedule !== "once" && (
                <p className="text-sm text-muted-foreground">Outlook links cannot set repeats. This task will be downloaded as a repeating .ics file instead.</p>
              )}
              <p className="text-xs text-muted-foreground">Later edits or deletions in tr4cka do not change the calendar. Ticking a calendar event does not tick the task.</p>
              <div className="flex gap-3">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setExportTask(null)}>Cancel</Button>
                <Button
                  type="button"
                  className="flex-1"
                  onClick={() => {
                    if (!exportTask) return
                    if (exportTask.calendarAddedAt && !window.confirm("This task has already been added to your calendar. Add it again?")) return
                    localStorage.setItem("tr4cka-calendar-provider", exportProvider)
                    const event = taskToCalendarEvent(exportTask, exportReminder)
                    if (exportProvider === "google") {
                      window.open(googleCalendarUrl(event), "_blank", "noopener,noreferrer")
                    } else if (exportProvider === "outlook" && event.recurrence) {
                      downloadIcs(`${exportTask.title}.ics`, [event])
                    } else if (exportProvider === "outlook-work" && event.recurrence) {
                      downloadIcs(`${exportTask.title}.ics`, [event])
                    } else if (exportProvider === "outlook") {
                      window.open(outlookCalendarUrl(event), "_blank", "noopener,noreferrer")
                    } else if (exportProvider === "outlook-work") {
                      window.open(outlookWorkCalendarUrl(event), "_blank", "noopener,noreferrer")
                    } else {
                      downloadIcs(`${exportTask.title}.ics`, [event])
                    }
                    if (user?.uid) {
                      void dispatch(updateTaskAction(exportTask.id, { calendarAddedAt: Date.now() }, user.uid))
                    }
                    setExportTask(null)
                  }}
                >
                  Add
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TaskForm task={editing} open={formOpen} onOpenChange={(open) => { setFormOpen(open); if (!open) setEditing(null) }} onSubmit={submitTask} />
    </div>
  )
}
