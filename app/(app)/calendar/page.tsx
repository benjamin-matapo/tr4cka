"use client"

import { useMemo, useState } from "react"
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek, subMonths } from "date-fns"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useAppSelector } from "@/store/hooks"
import { useToday } from "@/hooks/useToday"
import { toDateKey } from "@/lib/dates"
import { scoreColour, scoreTextColour } from "@/lib/design"
import { tasksForDate } from "@/lib/progress"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export default function CalendarPage() {
  const today = useToday()
  const [month, setMonth] = useState(startOfMonth(today))
  const [selected, setSelected] = useState<string>(toDateKey(today))
  const { historicalData } = useAppSelector((state) => state.analytics)
  const { tasks } = useAppSelector((state) => state.tasks)
  const [expanded, setExpanded] = useState(false)

  const days = useMemo(() => eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  }), [month])

  const selectedRecord = historicalData.find((item) => item.date === selected)
  const selectedDate = new Date(`${selected}T00:00:00`)
  const selectedTasks = tasksForDate(tasks, selectedDate).sort((a, b) => {
    if (!a.dueTime && b.dueTime) return 1
    if (a.dueTime && !b.dueTime) return -1
    return (a.dueTime || "").localeCompare(b.dueTime || "")
  })

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Progress</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">{format(month, "MMMM yyyy")}</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setMonth(subMonths(month, 1))} className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-border bg-card" aria-label="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setMonth(startOfMonth(today))} className="h-11 rounded-[12px] border border-border bg-card px-3 text-sm">Today</button>
          <button type="button" onClick={() => setMonth(addMonths(month, 1))} className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-border bg-card" aria-label="Next month">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      <section className="rounded-[16px] border border-border bg-card p-3 sm:p-5">
        <div className="mb-2 grid grid-cols-7">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <div key={day} className="py-2 text-center text-xs font-medium text-muted-foreground">{day}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {days.map((date) => {
            const key = toDateKey(date)
            const record = historicalData.find((item) => item.date === key)
            const rate = record && record.totalTasks > 0 ? record.completionRate : null
            const dayTasks = tasksForDate(tasks, date).sort((a, b) =>
              (a.dueTime || "99:99").localeCompare(b.dueTime || "99:99"),
            )
            const isToday = key === toDateKey(today)
            const isSelected = key === selected
            return (
              <button
                type="button"
                key={key}
                onClick={() => {
                  setSelected(key)
                  setExpanded(true)
                }}
                className={`relative flex aspect-[0.78] min-w-0 flex-col overflow-hidden rounded-[10px] border text-[11px] sm:aspect-square sm:text-sm ${rate === null ? "text-foreground" : ""} ${isSameMonth(date, month) ? "" : "opacity-45"} ${isToday ? "ring-2 ring-foreground ring-offset-2 ring-offset-card" : "border-border"} ${isSelected ? "outline outline-2 outline-offset-2 outline-foreground" : ""}`}
                style={rate === null
                  ? { backgroundColor: "hsl(var(--muted))" }
                  : { backgroundColor: scoreColour(rate), color: scoreTextColour(rate) }}
                aria-label={`${format(date, "d MMMM yyyy")}: ${dayTasks.length} tasks, ${rate === null ? "no recorded progress" : `${rate}% complete`}`}
              >
                <span className="mt-1.5 font-medium leading-none sm:mt-2">{format(date, "d")}</span>
                <div className="mt-1 flex w-full flex-1 flex-col gap-0.5 px-0.5 sm:px-1">
                  {dayTasks.slice(0, 2).map((task) => (
                    <span
                      key={task.id}
                      className="truncate rounded-[3px] border border-black/10 bg-white/75 px-0.5 text-left text-[7px] leading-3 text-[#171917] sm:text-[9px]"
                      title={`${task.dueTime ? `${task.dueTime} · ` : ""}${task.title}`}
                    >
                      {task.dueTime ? `${task.dueTime} ` : ""}{task.title}
                    </span>
                  ))}
                  {dayTasks.length > 2 && (
                    <span className="text-[7px] leading-3 opacity-80 sm:text-[9px]">+{dayTasks.length - 2} more</span>
                  )}
                </div>
                {rate !== null && (
                  <span className="mb-1 font-mono tabular-nums text-[8px] font-semibold leading-none sm:text-[10px]">{rate}%</span>
                )}
              </button>
            )
          })}
        </div>
        <div className="mt-5 flex items-center gap-3 text-xs text-muted-foreground">
          <span>0%</span>
          <div className="flex h-2 flex-1 gap-px overflow-hidden rounded-full" aria-label="Score scale from red to amber to green">
            {Array.from({ length: 20 }, (_, index) => (
              <span key={index} className="h-full flex-1" style={{ backgroundColor: scoreColour(index * 5) }} />
            ))}
          </div>
          <span>100%</span>
        </div>
      </section>

      <section className="rounded-[16px] border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">{format(new Date(`${selected}T00:00:00`), "EEEE, d MMMM yyyy")}</h2>
        {selectedTasks.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No tasks scheduled for this day.</p>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {selectedTasks.map((task) => {
              const item = selectedRecord?.items?.[task.id]
              const done = item?.done === true
              const missed = selectedDate < today && !done
              return (
                <div
                  key={task.id}
                  className={`flex items-center gap-3 rounded-[12px] border px-3 py-3 text-sm ${
                    done
                      ? "border-green-600/30 bg-green-600/10"
                      : missed
                        ? "border-destructive/30 bg-destructive/10"
                        : "border-amber-500/30 bg-amber-500/10"
                  }`}
                >
                  <div className={`h-9 w-1 rounded-full ${done ? "bg-[#2F9E62]" : missed ? "bg-[#D9483B]" : "bg-[#E9A23B]"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{task.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{task.dueTime || "All day"}</p>
                  </div>
                  <span className={`text-xs font-semibold ${done ? "text-green-700 dark:text-green-400" : missed ? "text-destructive" : "text-amber-700 dark:text-amber-400"}`}>
                    {done ? "Done" : missed ? "Missed" : selectedDate > today ? "Planned" : "Pending"}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <Dialog open={expanded} onOpenChange={setExpanded}>
        <DialogContent className="max-h-[82dvh] overflow-y-auto rounded-[16px]">
          <DialogHeader>
            <DialogTitle>{format(selectedDate, "EEEE, d MMMM yyyy")}</DialogTitle>
          </DialogHeader>
          {selectedTasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tasks scheduled for this day.</p>
          ) : (
            <div className="space-y-2">
              {selectedTasks.map((task) => {
                const item = selectedRecord?.items?.[task.id]
                const done = item?.done === true
                const missed = selectedDate < today && !done
                const status = done ? "Done" : missed ? "Missed" : selectedDate > today ? "Planned" : "Pending"
                return (
                  <div
                    key={task.id}
                    className={`flex items-stretch overflow-hidden rounded-[12px] border ${
                      done
                        ? "border-green-600/30"
                        : missed
                          ? "border-destructive/30"
                          : "border-amber-500/30"
                    }`}
                  >
                    <div className={`w-2 shrink-0 ${done ? "bg-[#2F9E62]" : missed ? "bg-[#D9483B]" : "bg-[#E9A23B]"}`} />
                    <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3">
                      <div className="w-16 shrink-0 text-sm font-semibold">{task.dueTime || "All day"}</div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{task.title}</p>
                        {task.description && <p className="mt-0.5 truncate text-xs text-muted-foreground">{task.description}</p>}
                      </div>
                      <span className={`shrink-0 text-xs font-semibold ${done ? "text-green-700 dark:text-green-400" : missed ? "text-destructive" : "text-amber-700 dark:text-amber-400"}`}>
                        {status}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
