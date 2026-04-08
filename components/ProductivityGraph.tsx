"use client"

import { useMemo, useEffect } from "react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useAppSelector, useAppDispatch } from "@/store/hooks"
import { setSelectedFilter, setChartData, setAverageCompletion, setCurrentStreak } from "@/store/slices/analyticsSlice"
import { calculateAnalyticsData, calculateAverageCompletionRate, calculateStreak, getDateRangeForFilter } from "@/lib/services/analyticsService"
import type { TimeFilter, AnalyticsDataPoint } from "@/types"
import { TrendingUp, TrendingDown, Minus, Flame, Target } from "lucide-react"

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
    if (chartData.length < 2) return { direction: "stable" as const, value: 0 }
    
    const midpoint = Math.floor(chartData.length / 2)
    const firstHalf = chartData.slice(0, midpoint)
    const secondHalf = chartData.slice(midpoint)
    
    const firstAvg = firstHalf.reduce((a, b) => a + b.completionRate, 0) / firstHalf.length
    const secondAvg = secondHalf.reduce((a, b) => a + b.completionRate, 0) / secondHalf.length
    
    const diff = secondAvg - firstAvg
    return {
      direction: diff > 5 ? "up" as const : diff < -5 ? "down" as const : "stable" as const,
      value: Math.abs(Math.round(diff)),
    }
  }, [chartData])

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  }

  const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-background border rounded-lg shadow-lg p-3">
          <p className="font-medium">{label ? formatDate(label) : ""}</p>
          <p className="text-sm text-primary">
            Completion: <span className="font-semibold">{payload[0].value}%</span>
          </p>
        </div>
      )
    }
    return null
  }

  return (
    <Card className="w-full">
      <CardHeader className="pb-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <CardTitle className="text-xl font-bold">Productivity Overview</CardTitle>
          <div className="flex gap-2">
            {filters.map((filter) => (
              <Button
                key={filter.value}
                variant={selectedFilter === filter.value ? "default" : "outline"}
                size="sm"
                onClick={() => dispatch(setSelectedFilter(filter.value))}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <StatCard
            icon={<Target className="h-5 w-5" />}
            label="Average"
            value={`${averageCompletion}%`}
            color={averageCompletion >= 75 ? "text-green-500" : averageCompletion >= 50 ? "text-yellow-500" : "text-red-500"}
          />
          <StatCard
            icon={<Flame className="h-5 w-5" />}
            label="Streak"
            value={`${currentStreak} days`}
            color="text-orange-500"
          />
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
        </div>

        <div className="h-[300px] w-full">
          {chartData.length === 0 ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <div className="text-center space-y-2">
                <p className="font-medium">No data available</p>
                <p className="text-sm">Complete tasks to see your productivity trends</p>
              </div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDate}
                  className="text-xs"
                  tick={{ fill: "hsl(var(--muted-foreground))" }}
                />
                <YAxis
                  domain={[0, 100]}
                  className="text-xs"
                  tick={{ fill: "hsl(var(--muted-foreground))" }}
                  tickFormatter={(value) => `${value}%`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="completionRate"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  fill="url(#colorRate)"
                  dot={{ fill: "hsl(var(--primary))", strokeWidth: 0, r: 3 }}
                  activeDot={{ r: 5, fill: "hsl(var(--primary))" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="text-sm text-muted-foreground text-center">
          Task completion rate over time
        </div>
      </CardContent>
    </Card>
  )
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <div className="bg-muted/50 rounded-lg p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className={color}>{icon}</span>
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
    </div>
  )
}
