import { useEffect, useState } from "react"

export const useDateChange = (callback: () => void) => {
  const [currentDate, setCurrentDate] = useState(() => new Date().toDateString())

  useEffect(() => {
    const interval = setInterval(() => {
      const nextDate = new Date().toDateString()
      if (nextDate !== currentDate) {
        setCurrentDate(nextDate)
        callback()
      }
    }, 60_000)

    return () => clearInterval(interval)
  }, [callback, currentDate])
}
