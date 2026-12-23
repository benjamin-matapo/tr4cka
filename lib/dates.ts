import { format, parseISO } from "date-fns"

export function toDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd")
}

export function parseDateKey(dateKey: string): Date {
  return parseISO(`${dateKey}T00:00:00`)
}

export function addLocalDays(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}
