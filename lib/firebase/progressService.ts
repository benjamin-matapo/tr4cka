import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  where,
  Unsubscribe,
} from "firebase/firestore"
import { db } from "./config"
import { store } from "@/store"
import { setError, setProgressLoaded } from "@/store/slices/taskSlice"
import { setHistoricalData } from "@/store/slices/analyticsSlice"
import { addLocalDays, toDateKey } from "@/lib/dates"
import { buildDayRecord, missingDates } from "@/lib/progress"
import type { DailyProgress } from "@/types"

let reconciling = false

export const subscribeToUserProgress = (uid: string): Unsubscribe => {
  const progressQuery = query(collection(db, "dailyProgress"), where("userId", "==", uid))
  return onSnapshot(
    progressQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.metadata.fromCache) return
      const records: DailyProgress[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data()
          return {
            id: docSnap.id,
            userId: data.userId,
            date: data.date,
            v: data.v,
            items: data.items,
            totalTasks: data.totalTasks || 0,
            completedTasks: data.completedTasks || 0,
            completionRate: data.completionRate || 0,
            timestamp: data.timestamp instanceof Timestamp ? data.timestamp.toMillis() : Date.now(),
          } as DailyProgress
        })
        .sort((a, b) => b.date.localeCompare(a.date))
      store.dispatch(setHistoricalData(records))
      store.dispatch(setProgressLoaded())
      void reconcileDayRecords(uid).catch((error) => {
        store.dispatch(setError(`Could not save daily progress: ${error instanceof Error ? error.message : String(error)}`))
      })
    },
    (error) => store.dispatch(setError(`Could not load daily progress: ${error.message}`)),
  )
}

export async function reconcileDayRecords(uid: string, dateOverride?: Date): Promise<void> {
  if (reconciling) return
  const state = store.getState()
  if (!state.tasks.tasksLoaded || !state.tasks.groupsLoaded || !state.tasks.progressLoaded) return

  reconciling = true
  try {
    const today = dateOverride || new Date()
    const todayKey = toDateKey(today)
    const yesterdayKey = addLocalDays(todayKey, -1)
    const tasks = state.tasks.tasks

    const todayDoneIds = state.analytics.historicalData
      .find((record) => record.date === todayKey)?.items
      ? Object.entries(
          state.analytics.historicalData.find((record) => record.date === todayKey)?.items || {},
        )
          .filter(([, item]) => item.done)
          .map(([taskId]) => taskId)
      : []
    const todayRecord = buildDayRecord(uid, today, tasks, todayDoneIds)
    await setDoc(doc(db, "dailyProgress", `${uid}_${todayKey}`), {
      ...todayRecord,
      timestamp: Timestamp.now(),
    })

    const v2Records = state.analytics.historicalData
      .filter((record) => record.v === 2)
      .sort((a, b) => b.date.localeCompare(a.date))
    const latestV2 = v2Records[0]?.date
    if (!latestV2) return

    for (const dateKey of missingDates(latestV2, yesterdayKey)) {
      const date = new Date(`${dateKey}T00:00:00`)
      const recordRef = doc(db, "dailyProgress", `${uid}_${dateKey}`)
      const existing = await getDoc(recordRef)
      if (existing.exists()) continue
      const record = buildDayRecord(uid, date, tasks)
      await setDoc(recordRef, { ...record, timestamp: Timestamp.now() })
    }
  } finally {
    reconciling = false
  }
}
