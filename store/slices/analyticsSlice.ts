import { createSlice, PayloadAction } from "@reduxjs/toolkit"
import type { DailyProgress, TimeFilter, AnalyticsDataPoint } from "@/types"

interface AnalyticsState {
  historicalData: DailyProgress[]
  selectedFilter: TimeFilter
  chartData: AnalyticsDataPoint[]
  isLoading: boolean
  averageCompletion: number
  currentStreak: number
}

const initialState: AnalyticsState = {
  historicalData: [],
  selectedFilter: "7d",
  chartData: [],
  isLoading: false,
  averageCompletion: 0,
  currentStreak: 0,
}

const analyticsSlice = createSlice({
  name: "analytics",
  initialState,
  reducers: {
    setHistoricalData(state, action: PayloadAction<DailyProgress[]>) {
      state.historicalData = action.payload
    },
    setSelectedFilter(state, action: PayloadAction<TimeFilter>) {
      state.selectedFilter = action.payload
    },
    setChartData(state, action: PayloadAction<AnalyticsDataPoint[]>) {
      state.chartData = action.payload
    },
    setLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload
    },
    setAverageCompletion(state, action: PayloadAction<number>) {
      state.averageCompletion = action.payload
    },
    setCurrentStreak(state, action: PayloadAction<number>) {
      state.currentStreak = action.payload
    },
  },
})

export const {
  setHistoricalData,
  setSelectedFilter,
  setChartData,
  setLoading,
  setAverageCompletion,
  setCurrentStreak,
} = analyticsSlice.actions

export default analyticsSlice.reducer
