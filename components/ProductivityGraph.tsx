"use client"

import { useMemo, useEffect } from "react"
import { motion } from "framer-motion"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useAppSelector, useAppDispatch } from "@/store/hooks"
import { setSelectedFilter, setChartData, setAverageCompletion, setCurrentStreak } from "@/store/slices/analyticsSlice"
import { calculateAnalyticsData, calculateAverageCompletionRate, calculateStreak, getDateRangeForFilter } from "@/lib/services/analyticsService"
import type { TimeFilter, AnalyticsDataPoint } from "@/types"
import { TrendingUp, TrendingDown, Minus, Flame, Target } from "lucide-react"
import { addLocalDays } from "@/lib/dates"

const filters: { value: TimeFilter; label: string }[] = [
  { value: "7d", label: "7 Days" },
  { value: "14d", label: "14 Days" },
  { value: "30d", label: "30 Days" },
  { value: "365d", label: "1 Year" },
]

export function ProductivityGraph() {
  const dispatch = useAppDispatch()
  const { selectedFilter, chartData, historicalData, averageCompletion, currentStreak } = useAppSelector(
    (state) => state.analytics
  )

  useEffect(() => {
    const data = calculateAnalyticsData(historicalData, selectedFilter)
    dispatch(setChartData(data))
    dispatch(setAverageCompletion(calculateAverageCompletionRate(data)))
    dispatch(setCurrentStreak(calculateStreak(data)))
  }, [historicalData, selectedFilter, dispatch])

  const trend = useMemo(() => {
    const { startDate, endDate } = getDateRangeForFilter(selectedFilter)
    const dayCount = Math.max(1, Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1)
    const previousEnd = addLocalDays(startDate, -1)
    const previousStart = addLocalDays(previousEnd, -(dayCount - 1))
    const selected = historicalData.filter((record) => record.date >= startDate && record.date <= endDate && record.totalTasks > 0)
    const previous = historicalData.filter((record) => record.date >= previousStart && record.date <= previousEnd && record.totalTasks > 0)
    const average = (records: typeof historicalData) =>
      records.length === 0 ? 0 : records.reduce((sum, record) => sum + record.completionRate, 0) / records.length
    const diff = average(selected) - average(previous)
    return {
      direction: diff > 5 ? "up" as const : diff < -5 ? "down" as const : "stable" as const,
      value: Math.abs(Math.round(diff)),
    }
  }, [historicalData, selectedFilter])

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  }

  const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; payload: any }>; label?: string }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload as AnalyticsDataPoint
      return (
        <div className="bg-background border-2 rounded-xl shadow-xl p-4 min-w-[140px]">
          <p className="font-semibold text-sm mb-2">{label ? formatDate(label) : ""}</p>
          <div className="space-y-1">
            <p className="text-sm text-primary font-medium">
              Completion: <span className="font-bold text-base">{payload[0].value}%</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {data.completedTasks} / {data.totalTasks} tasks
            </p>
          </div>
        </div>
      )
    }
    return null
  }

  return (
    <Card className="w-full border-2 shadow-lg">
      <CardHeader className="pb-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <CardTitle className="text-2xl font-bold tracking-tight">Productivity Overview</CardTitle>
          <div className="flex gap-2">
            {filters.map((filter) => (
              <Button
                key={filter.value}
                variant={selectedFilter === filter.value ? "default" : "outline"}
                size="sm"
                onClick={() => dispatch(setSelectedFilter(filter.value))}
                className="font-medium transition-all duration-200"
              >
                {filter.label}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <StatCard
              icon={<Target className="h-5 w-5" />}
              label="Average"
              value={`${averageCompletion}%`}
              color={averageCompletion >= 75 ? "text-green-500" : averageCompletion >= 50 ? "text-yellow-500" : "text-red-500"}
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <StatCard
              icon={<Flame className="h-5 w-5" />}
              label="Streak"
              value={`${currentStreak} days`}
              color="text-orange-500"
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <StatCard
              icon={
                trend.direction === "up" ? (
                  <TrendingUp className="h-5 w-5" />
                ) : trend.direction === "down" ? (
                  <TrendingDown className="h-5 w-5" />
                ) : (
                  <Minus className="h-5 w-5" />
                )
              }
              label="Trend"
              value={`${trend.direction === "up" ? "+" : trend.direction === "down" ? "-" : ""}${trend.value}%`}
              color={trend.direction === "up" ? "text-green-500" : trend.direction === "down" ? "text-red-500" : "text-muted-foreground"}
            />
          </motion.div>
        </div>

        <div className="h-[350px] w-full">
          {chartData.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
              className="flex items-center justify-center h-full text-muted-foreground"
            >
              <div className="text-center space-y-2">
                <p className="font-medium text-lg">No data available</p>
                <p className="text-sm">Complete tasks to see your productivity trends</p>
              </div>
            </motion.div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDate}
                  className="text-xs"
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  className="text-xs"
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  tickFormatter={(value) => `${value}%`}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip 
                  content={<CustomTooltip />} 
                  cursor={{ stroke: "hsl(var(--primary))", strokeWidth: 1, strokeDasharray: "3 3" }}
                />
                <Area
                  type="monotone"
                  dataKey="completionRate"
                  stroke="hsl(var(--primary))"
                  strokeWidth={3}
                  fill="url(#colorRate)"
                  dot={{ fill: "hsl(var(--primary))", strokeWidth: 2, r: 4, stroke: "hsl(var(--background))" }}
                  activeDot={{ r: 6, fill: "hsl(var(--primary))", stroke: "hsl(var(--background))", strokeWidth: 2 }}
                  animationDuration={1000}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="text-sm text-muted-foreground text-center font-medium">
          Task completion rate over time
        </div>
      </CardContent>
    </Card>
  )
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <div className="bg-gradient-to-br from-muted/50 to-muted/30 rounded-xl p-4 border hover:border-primary/20 transition-colors">
      <div className="flex items-center gap-2 mb-2">
        <span className={color}>{icon}</span>
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
      </div>
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
    </div>
  )
}
