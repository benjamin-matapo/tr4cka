import {
  collection,
  doc,
  setDoc,
  query,
  where,
  getDocs,
  Timestamp,
  orderBy,
} from "firebase/firestore"
import { db } from "@/lib/firebase/config"
import type { DailyProgress, TimeFilter, AnalyticsDataPoint } from "@/types"
import { addLocalDays, toDateKey } from "@/lib/dates"
import { currentStreak } from "@/lib/progress"

const COMPLETION_RATES = {
  POOR: 25,
  FAIR: 50,
  GOOD: 75,
  EXCELLENT: 100,
}

export function getCompletionColor(rate: number): string {
  if (rate >= COMPLETION_RATES.EXCELLENT) return "bg-green-500"
  if (rate >= COMPLETION_RATES.GOOD) return "bg-lime-500"
  if (rate >= COMPLETION_RATES.FAIR) return "bg-yellow-500"
  if (rate >= COMPLETION_RATES.POOR) return "bg-orange-500"
  return "bg-red-500"
}

export function getCompletionColorClass(rate: number): string {
  if (rate >= COMPLETION_RATES.EXCELLENT) return "text-green-500"
  if (rate >= COMPLETION_RATES.GOOD) return "text-lime-500"
  if (rate >= COMPLETION_RATES.FAIR) return "text-yellow-500"
  if (rate >= COMPLETION_RATES.POOR) return "text-orange-500"
  return "text-red-500"
}

export async function saveDailyProgress(
  userId: string,
  date: string,
  totalTasks: number,
  completedTasks: number
): Promise<void> {
  const completionRate = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100)
  const docId = `${userId}_${date}`

  await setDoc(doc(db, "dailyProgress", docId), {
    userId,
    date,
    totalTasks,
    completedTasks,
    completionRate,
    timestamp: Timestamp.now(),
  })
}

export async function fetchDailyProgressRange(
  userId: string,
  startDate: string,
  endDate: string
): Promise<DailyProgress[]> {
  const progressQuery = query(
    collection(db, "dailyProgress"),
    where("userId", "==", userId),
    where("date", ">=", startDate),
    where("date", "<=", endDate),
    orderBy("date", "asc")
  )

  const snapshot = await getDocs(progressQuery)
  return snapshot.docs.map((docSnap) => {
    const data = docSnap.data()
    return {
      id: docSnap.id,
      userId: data.userId,
      date: data.date,
      totalTasks: data.totalTasks,
      completedTasks: data.completedTasks,
      completionRate: data.completionRate,
      timestamp: data.timestamp instanceof Timestamp 
        ? data.timestamp.toMillis() 
        : Date.now(),
    }
  })
}

export async function fetchAllUserProgress(userId: string): Promise<DailyProgress[]> {
  const progressQuery = query(
    collection(db, "dailyProgress"),
    where("userId", "==", userId),
    orderBy("date", "desc")
  )

  const snapshot = await getDocs(progressQuery)
  return snapshot.docs.map((docSnap) => {
    const data = docSnap.data()
    return {
      id: docSnap.id,
      userId: data.userId,
      date: data.date,
      totalTasks: data.totalTasks,
      completedTasks: data.completedTasks,
      completionRate: data.completionRate,
      timestamp: data.timestamp instanceof Timestamp
        ? data.timestamp.toMillis()
        : Date.now(),
    }
  })
}

export function getDateRangeForFilter(filter: TimeFilter): { startDate: string; endDate: string } {
  const endDate = new Date()
  const startDate = new Date()
  startDate.setHours(0, 0, 0, 0)
  
  switch (filter) {
    case "7d":
      startDate.setDate(startDate.getDate() - 7)
      break
    case "30d":
      startDate.setDate(startDate.getDate() - 30)
      break
    case "90d":
      startDate.setDate(startDate.getDate() - 90)
      break
    case "365d":
      startDate.setDate(startDate.getDate() - 365)
      break
  }

  return {
    startDate: toDateKey(startDate),
    endDate: toDateKey(endDate),
  }
}

export function calculateAnalyticsData(
  progress: DailyProgress[],
  filter: TimeFilter
): AnalyticsDataPoint[] {
  const { startDate, endDate } = getDateRangeForFilter(filter)
  
  const today = toDateKey(new Date())
  const filtered = progress.filter((p) =>
    p.date >= startDate &&
    p.date <= endDate &&
    p.date < today &&
    p.totalTasks > 0
  )
  
  return filtered.map((p) => ({
    date: p.date,
    completionRate: p.completionRate,
    completedTasks: p.completedTasks,
    totalTasks: p.totalTasks,
  })).sort((a, b) => a.date.localeCompare(b.date))
}

export function calculateAverageCompletionRate(data: AnalyticsDataPoint[]): number {
  if (data.length === 0) return 0
  const sum = data.reduce((acc, d) => acc + d.completionRate, 0)
  return Math.round(sum / data.length)
}

export function calculateStreak(data: AnalyticsDataPoint[]): number {
  return currentStreak(
    data.map((point) => ({
      date: point.date,
      totalTasks: point.totalTasks,
      completedTasks: point.completedTasks,
      completionRate: point.completionRate,
    })),
    toDateKey(new Date()),
  )
}
