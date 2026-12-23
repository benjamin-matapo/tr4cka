"use client"

import { useMemo, useState } from "react"
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts"
import { useAppSelector } from "@/store/hooks"
import { useToday } from "@/hooks/useToday"
import { toDateKey } from "@/lib/dates"
import { completionRate, currentStreak, STREAK_THRESHOLD } from "@/lib/progress"
import { scoreColour } from "@/lib/design"
import type { TimeFilter } from "@/types"

const filters: { value: TimeFilter; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "365d", label: "1 year" },
]

export default function InsightsPage() {
  const today = useToday()
  const todayKey = toDateKey(today)
  const [filter, setFilter] = useState<TimeFilter>("30d")
  const { historicalData, isLoading } = useAppSelector((state) => ({ historicalData: state.analytics.historicalData, isLoading: state.tasks.progressLoaded === false }))

  const records = useMemo(() => {
    const days = filter === "7d" ? 7 : filter === "30d" ? 30 : filter === "90d" ? 90 : 365
    const cutoff = new Date(today)
    cutoff.setDate(cutoff.getDate() - days)
    const cutoffKey = toDateKey(cutoff)
    return historicalData
      .filter((record) => record.date >= cutoffKey && record.date < todayKey && record.totalTasks > 0)
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [historicalData, filter, today, todayKey])

  const average = records.length === 0 ? 0 : Math.round(records.reduce((sum, record) => sum + record.completionRate, 0) / records.length)
  const streak = currentStreak(records, todayKey)
  const bestStreak = useMemo(() => {
    let best = 0
    let running = 0
    for (const record of records) {
      if (record.completionRate >= STREAK_THRESHOLD) {
        running++
        best = Math.max(best, running)
      } else {
        running = 0
      }
    }
    return best
  }, [records])

  const firstPeriod = records.slice(0, Math.ceil(records.length / 2))
  const secondPeriod = records.slice(Math.ceil(records.length / 2))
  const firstAverage = firstPeriod.length ? firstPeriod.reduce((sum, record) => sum + record.completionRate, 0) / firstPeriod.length : 0
  const secondAverage = secondPeriod.length ? secondPeriod.reduce((sum, record) => sum + record.completionRate, 0) / secondPeriod.length : 0
  const trend = Math.round(secondAverage - firstAverage)

  const weekdayData = useMemo(() => {
    const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    return names.map((name, weekday) => {
      const matching = records.filter((record) => new Date(`${record.date}T00:00:00`).getDay() === weekday)
      return {
        name,
        rate: matching.length ? Math.round(matching.reduce((sum, record) => sum + record.completionRate, 0) / matching.length) : 0,
      }
    })
  }, [records])

  const totals = useMemo(() => records.reduce(
    (result, record) => ({
      done: result.done + record.completedTasks,
      missed: result.missed + Math.max(0, record.totalTasks - record.completedTasks),
    }),
    { done: 0, missed: 0 },
  ), [records])

  const habitData = useMemo(() => {
    const habits = new Map<string, { title: string; done: number; total: number }>()
    records.forEach((record) => {
      Object.values(record.items || {}).forEach((item) => {
        const existing = habits.get(item.title) || { title: item.title, done: 0, total: 0 }
        existing.total++
        if (item.done) existing.done++
        habits.set(item.title, existing)
      })
    })
    return Array.from(habits.values())
      .map((habit) => ({ title: habit.title, rate: completionRate(habit.done, habit.total) }))
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 8)
  }, [records])

  if (isLoading) {
    return (
      <div className="grid gap-4" aria-label="Loading insights">
        {[1, 2, 3, 4].map((item) => <div key={item} className="h-32 animate-pulse rounded-[16px] border border-border bg-muted" />)}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Finished days</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Insights</h1>
        </div>
        <div className="flex gap-1 rounded-[14px] border border-border bg-card p-1" aria-label="Insight period">
          {filters.map((item) => (
            <button type="button" key={item.value} onClick={() => setFilter(item.value)} className={`h-9 rounded-[10px] px-3 text-sm ${filter === item.value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {records.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-border px-6 py-16 text-center">
          <p className="font-medium">No finished-day data yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Complete tasks on another day to build your insights.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Average", value: `${average}%` },
              { label: "Current streak", value: `${streak} days` },
              { label: "Best streak", value: `${bestStreak} days` },
              { label: "Trend", value: `${trend > 0 ? "+" : ""}${trend}%` },
            ].map((card) => (
              <div key={card.label} className="rounded-[16px] border border-border bg-card p-4">
                <p className="text-sm text-muted-foreground">{card.label}</p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-semibold">{card.value}</p>
              </div>
            ))}
          </div>

          <section className="rounded-[16px] border border-border bg-card p-4 sm:p-5">
            <h2 className="mb-4 text-base font-semibold">Daily completion</h2>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={records}>
                  <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={(value) => String(value).slice(5)} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={(value) => `${value}%`} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(value) => [`${value}%`, "Completion"]} />
                  <Area type="monotone" dataKey="completionRate" stroke="hsl(var(--foreground))" fill="hsl(var(--muted))" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-[16px] border border-border bg-card p-4 sm:p-5">
              <h2 className="mb-4 text-base font-semibold">By weekday</h2>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weekdayData}>
                    <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value) => [`${value}%`, "Average"]} />
                    <Bar dataKey="rate" radius={[6, 6, 0, 0]}>
                      {weekdayData.map((entry) => <Cell key={entry.name} fill={scoreColour(entry.rate)} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-[16px] border border-border bg-card p-4 sm:p-5">
              <h2 className="mb-4 text-base font-semibold">Done against missed</h2>
              <div className="flex h-[220px] items-center">
                <ResponsiveContainer width="55%" height="100%">
                  <PieChart>
                    <Pie data={[{ name: "Done", value: totals.done }, { name: "Missed", value: totals.missed }]} dataKey="value" innerRadius={52} outerRadius={82} stroke="none">
                      <Cell fill={scoreColour(100)} />
                      <Cell fill="#D9483B" />
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-3 text-sm">
                  <p><span className="mr-2 inline-block h-3 w-3 rounded-full" style={{ backgroundColor: scoreColour(100) }} />Done <strong className="ml-1 font-mono">{totals.done}</strong></p>
                  <p><span className="mr-2 inline-block h-3 w-3 rounded-full bg-[#D9483B]" />Missed <strong className="ml-1 font-mono">{totals.missed}</strong></p>
                </div>
              </div>
            </section>
          </div>

          <section className="rounded-[16px] border border-border bg-card p-4 sm:p-5">
            <h2 className="mb-4 text-base font-semibold">Per-habit completion</h2>
            {habitData.length === 0 ? (
              <p className="text-sm text-muted-foreground">No habits in the selected period.</p>
            ) : (
              <div className="space-y-4">
                {habitData.map((habit) => (
                  <div key={habit.title}>
                    <div className="mb-1 flex justify-between text-sm"><span className="truncate pr-3">{habit.title}</span><span className="font-mono tabular-nums">{habit.rate}%</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{ width: `${habit.rate}%`, backgroundColor: scoreColour(habit.rate) }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
