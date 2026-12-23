"use client"

import { useEffect, useState } from "react"
import { toDateKey } from "@/lib/dates"

export function getEffectiveToday(): Date {
  if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
    const override = new URLSearchParams(window.location.search).get("today")
    if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) {
      const [year, month, day] = override.split("-").map(Number)
      return new Date(year, month - 1, day)
    }
  }
  return new Date()
}

export function useToday(): Date {
  const [today, setToday] = useState(getEffectiveToday)

  useEffect(() => {
    const update = () => setToday(getEffectiveToday())

    const scheduleMidnight = () => {
      update()
      const now = new Date()
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      return window.setTimeout(scheduleMidnight, midnight.getTime() - now.getTime() + 100)
    }

    const timeout = scheduleMidnight()
    document.addEventListener("visibilitychange", update)
    window.addEventListener("focus", update)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener("visibilitychange", update)
      window.removeEventListener("focus", update)
    }
  }, [])

  return today
}
