"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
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
    if (rate === null) return "bg-muted/30 hover:bg-muted/50 dark:bg-muted/20 dark:hover:bg-muted/30"
    if (rate === 0) return "bg-gradient-to-br from-red-500 to-red-600 text-white hover:from-red-600 hover:to-red-700 shadow-md"
    if (rate < 25) return "bg-gradient-to-br from-orange-400 to-red-500 text-white hover:from-orange-500 hover:to-red-600 shadow-md"
    if (rate < 50) return "bg-gradient-to-br from-yellow-500 to-amber-500 text-white hover:from-yellow-600 hover:to-amber-600 shadow-md"
    if (rate < 75) return "bg-gradient-to-br from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600 shadow-md"
    return "bg-gradient-to-br from-green-500 to-emerald-600 text-white hover:from-green-600 hover:to-emerald-700 shadow-md"
  }

  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  return (
    <Card className="w-full border-2 shadow-lg">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-2xl font-bold tracking-tight">
            {format(currentMonth, "MMMM yyyy")}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="hover:bg-accent"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentMonth(new Date())}
              className="font-medium"
            >
              Today
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="hover:bg-accent"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="pt-0">
        <div className="grid grid-cols-7 gap-2 mb-3">
          {weekDays.map((day) => (
            <div
              key={day}
              className="text-center text-sm font-semibold text-muted-foreground py-2"
            >
              {day}
            </div>
          ))}
        </div>
        
        <div className="grid grid-cols-7 gap-2">
          {calendarDays.map((day, index) => {
            const { rate, completed, total } = getCompletionForDate(day)
            const isCurrentMonth = isSameMonth(day, currentMonth)
            const isSelected = isToday(day)
            const isFuture = isAfter(day, new Date())
            
            return (
              <motion.button
                key={day.toISOString()}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.01, duration: 0.2 }}
                onClick={() => !isFuture && onDateClick?.(day)}
                disabled={isFuture}
                className={`
                  aspect-square p-2 rounded-xl flex flex-col items-center justify-center
                  transition-all duration-200 text-sm font-medium
                  ${isCurrentMonth ? "" : "opacity-30"}
                  ${isFuture ? "cursor-not-allowed opacity-40" : "hover:scale-105 cursor-pointer active:scale-95"}
                  ${isSelected ? "ring-2 ring-primary ring-offset-2 dark:ring-offset-background shadow-lg" : ""}
                  ${getDayColor(isFuture ? null : rate)}
                `}
                aria-label={`${format(day, 'MMMM d, yyyy')}${rate !== null ? ` - ${rate}% complete` : ''}`}
              >
                <span className="font-semibold">{format(day, "d")}</span>
                {rate !== null && rate > 0 && (
                  <motion.span 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.9 }}
                    transition={{ delay: 0.1 }}
                    className="text-[0.7rem] font-bold"
                  >
                    {rate}%
                  </motion.span>
                )}
              </motion.button>
            )
          })}
        </div>

        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
          <LegendItem color="from-red-500 to-red-600" label="0-25%" description="Needs Work" />
          <LegendItem color="from-yellow-500 to-amber-500" label="25-50%" description="Fair" />
          <LegendItem color="from-amber-500 to-orange-500" label="50-75%" description="Good" />
          <LegendItem color="from-green-500 to-emerald-600" label="75-100%" description="Excellent" />
        </div>
      </CardContent>
    </Card>
  )
}

function LegendItem({ color, label, description }: { color: string; label: string; description: string }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 hover:bg-muted/70 transition-colors">
      <div className={`w-5 h-5 rounded-lg bg-gradient-to-br ${color} shadow-sm`} />
      <div className="text-xs">
        <div className="font-semibold">{label}</div>
        <div className="text-muted-foreground">{description}</div>
      </div>
    </div>
  )
}
