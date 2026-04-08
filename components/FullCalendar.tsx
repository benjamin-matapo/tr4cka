"use client"

import { useMemo, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek, isBefore, isAfter } from "date-fns"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useAppSelector } from "@/store/hooks"
import type { DailyProgress, Task } from "@/types"

interface FullCalendarProps {
  onDateClick?: (date: Date) => void
}

export function FullCalendar({ onDateClick }: FullCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const { tasks } = useAppSelector((state) => state.tasks)
  const { historicalData } = useAppSelector((state) => state.analytics)

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth)
    const monthEnd = endOfMonth(currentMonth)
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 })
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 })
    
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd })
  }, [currentMonth])

  const getCompletionForDate = (date: Date): { rate: number | null; completed: number; total: number } => {
    const dateStr = format(date, "yyyy-MM-dd")
    const today = format(new Date(), "yyyy-MM-dd")
    
    if (dateStr === today) {
      const total = tasks.length
      const completed = tasks.filter((t) => t.completed).length
      return {
        rate: total === 0 ? null : Math.round((completed / total) * 100),
        completed,
        total,
      }
    }
    
    if (isBefore(date, new Date(today))) {
      const record = historicalData.find((d) => d.date === dateStr)
      if (record) {
        return {
          rate: record.completionRate,
          completed: record.completedTasks,
          total: record.totalTasks,
        }
      }
    }
    
    return { rate: null, completed: 0, total: 0 }
  }

  const getDayColor = (rate: number | null) => {
    if (rate === null) return "bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700"
    if (rate === 0) return "bg-red-500 text-white hover:bg-red-600"
    if (rate < 25) return "bg-red-400 text-white hover:bg-red-500"
    if (rate < 50) return "bg-yellow-500 text-white hover:bg-yellow-600"
    if (rate < 75) return "bg-amber-500 text-white hover:bg-amber-600"
    return "bg-green-500 text-white hover:bg-green-600"
  }

  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  return (
    <Card className="w-full">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xl font-bold">
            {format(currentMonth, "MMMM yyyy")}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentMonth(new Date())}
            >
              Today
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="pt-0">
        <div className="grid grid-cols-7 gap-1 mb-2">
          {weekDays.map((day) => (
            <div
              key={day}
              className="text-center text-sm font-medium text-muted-foreground py-2"
            >
              {day}
            </div>
          ))}
        </div>
        
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((day) => {
            const { rate, completed, total } = getCompletionForDate(day)
            const isCurrentMonth = isSameMonth(day, currentMonth)
            const isSelected = isToday(day)
            const isFuture = isAfter(day, new Date())
            
            return (
              <button
                key={day.toISOString()}
                onClick={() => !isFuture && onDateClick?.(day)}
                disabled={isFuture}
                className={`
                  aspect-square p-1 rounded-lg flex flex-col items-center justify-center
                  transition-all duration-200 text-sm
                  ${isCurrentMonth ? "" : "opacity-30"}
                  ${isFuture ? "cursor-not-allowed opacity-50" : "hover:scale-105 cursor-pointer"}
                  ${isSelected ? "ring-2 ring-primary ring-offset-2 dark:ring-offset-background" : ""}
                  ${getDayColor(isFuture ? null : rate)}
                `}
              >
                <span className="font-medium">{format(day, "d")}</span>
                {rate !== null && rate > 0 && (
                  <span className="text-[0.65rem] opacity-90">{rate}%</span>
                )}
              </button>
            )
          })}
        </div>

        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
          <LegendItem color="bg-red-500" label="0-25%" description="Needs Work" />
          <LegendItem color="bg-yellow-500" label="25-50%" description="Fair" />
          <LegendItem color="bg-amber-500" label="50-75%" description="Good" />
          <LegendItem color="bg-green-500" label="75-100%" description="Excellent" />
        </div>
      </CardContent>
    </Card>
  )
}

function LegendItem({ color, label, description }: { color: string; label: string; description: string }) {
  return (
    <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
      <div className={`w-4 h-4 rounded ${color}`} />
      <div className="text-xs">
        <div className="font-medium">{label}</div>
        <div className="text-muted-foreground">{description}</div>
      </div>
    </div>
  )
}
