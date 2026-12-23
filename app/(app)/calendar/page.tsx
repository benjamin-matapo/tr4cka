"use client"

import { useMemo, useState } from "react"
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek, subMonths } from "date-fns"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useAppSelector } from "@/store/hooks"
import { useToday } from "@/hooks/useToday"
import { toDateKey } from "@/lib/dates"
import { scoreColour, scoreTextColour } from "@/lib/design"

export default function CalendarPage() {
  const today = useToday()
  const [month, setMonth] = useState(startOfMonth(today))
  const [selected, setSelected] = useState<string>(toDateKey(today))
  const { historicalData } = useAppSelector((state) => state.analytics)

  const days = useMemo(() => eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  }), [month])

  const selectedRecord = historicalData.find((item) => item.date === selected)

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
            const future = date > today
            const isToday = key === toDateKey(today)
            const isSelected = key === selected
            return (
              <button
                type="button"
                key={key}
                disabled={future}
                onClick={() => setSelected(key)}
                className={`flex aspect-square min-w-0 flex-col items-center justify-center rounded-[10px] border text-[11px] sm:text-sm ${rate === null ? "text-foreground" : ""} ${isSameMonth(date, month) ? "" : "opacity-35"} ${isToday ? "ring-2 ring-foreground ring-offset-2 ring-offset-card" : "border-border"} ${isSelected ? "outline outline-2 outline-offset-2 outline-foreground" : ""}`}
                style={rate === null
                  ? { backgroundColor: "hsl(var(--muted))" }
                  : { backgroundColor: scoreColour(rate), color: scoreTextColour(rate) }}
                aria-label={`${format(date, "d MMMM yyyy")}: ${rate === null ? "no data" : `${rate}% complete`}`}
              >
                <span className="font-medium">{format(date, "d")}</span>
                <span className="font-mono tabular-nums text-[10px] font-semibold sm:text-xs">{rate === null ? "—" : `${rate}%`}</span>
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
        {!selectedRecord || selectedRecord.totalTasks === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No data for this day.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {Object.entries(selectedRecord.items || {}).map(([taskId, item]) => (
              <div key={taskId} className="flex items-center justify-between rounded-[12px] border border-border px-3 py-3 text-sm">
                <span className={item.done ? "" : "text-muted-foreground"}>{item.title}</span>
                <span className={`font-medium ${item.done ? "text-green-700 dark:text-green-400" : "text-muted-foreground"}`}>{item.done ? "Done" : "Missed"}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
