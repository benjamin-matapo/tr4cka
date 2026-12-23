import { format } from "date-fns"
import type { Task } from "@/types"
import { parseDateKey, toDateKey } from "./dates"

export type CalendarReminder = "start" | "10" | "30" | "none"

export interface CalendarEvent {
  uid: string
  title: string
  description: string
  start: Date
  end: Date
  allDay: boolean
  recurrence: string | null
  reminder: CalendarReminder
  timeZone: string
}

export function localDateTime(date: Date, dueTime?: string): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  if (dueTime && /^\d{2}:\d{2}$/.test(dueTime)) {
    const [hours, minutes] = dueTime.split(":").map(Number)
    result.setHours(hours, minutes, 0, 0)
  } else {
    result.setHours(0, 0, 0, 0)
  }
  return result
}

export function nextOccurrence(task: Task, now: Date = new Date(), dueTime = task.dueTime): Date {
  const startDate = task.startDate ? new Date(task.startDate) : new Date(task.createdAt)
  let candidate = localDateTime(now, dueTime)

  if (dueTime) {
    candidate = localDateTime(now, dueTime)
  } else {
    candidate = localDateTime(now)
  }

  if (task.schedule === "weekly") {
    const first = localDateTime(startDate, dueTime)
    const weekday = first.getDay()
    const target = new Date(candidate)
    target.setDate(target.getDate() + ((weekday - target.getDay() + 7) % 7))
    candidate = target
  }
  if (task.schedule === "custom") {
    if (task.recurrenceDates?.length) {
      const nextDateKey = task.recurrenceDates
        .filter((dateKey) => dateKey >= toDateKey(candidate))
        .sort()[0]
      if (nextDateKey) {
        candidate = localDateTime(parseDateKey(nextDateKey), dueTime)
      }
    } else if (task.recurrenceDays?.length) {
      const target = new Date(candidate)
      for (let offset = 0; offset <= 7; offset += 1) {
        const possible = new Date(candidate)
        possible.setDate(candidate.getDate() + offset)
        if (task.recurrenceDays.includes(possible.getDay())) {
          candidate = possible
          break
        }
      }
    }
  }

  const earliest = localDateTime(startDate, dueTime)
  if (candidate < earliest) candidate = earliest
  if (candidate <= now) {
    if (task.schedule === "weekly") {
      candidate.setDate(candidate.getDate() + 7)
    } else {
      candidate.setDate(candidate.getDate() + 1)
      candidate = localDateTime(candidate, dueTime)
    }
  }
  return candidate
}

export function recurrenceRule(task: Task): string | null {
  if (task.schedule === "daily") return "RRULE:FREQ=DAILY"
  if (task.schedule === "once") return null
  if (task.schedule === "custom") {
    if (task.recurrenceDates?.length) {
      return `RDATE;VALUE=DATE:${task.recurrenceDates.map((date) => date.replaceAll("-", "")).join(",")}`
    }
    if (task.recurrenceDays?.length) {
      const days = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"]
      return `RRULE:FREQ=WEEKLY;BYDAY=${task.recurrenceDays.map((day) => days[day]).join(",")}`
    }
  }
  if (task.schedule === "weekly") {
    const start = task.startDate ? new Date(task.startDate) : new Date(task.createdAt)
    const days = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"]
    return `RRULE:FREQ=WEEKLY;BYDAY=${days[start.getDay()]}`
  }
  return null
}

export function taskToCalendarEvent(
  task: Task,
  reminder: CalendarReminder = "start",
  now: Date = new Date(),
): CalendarEvent {
  const start = nextOccurrence(task, now)
  const allDay = !task.dueTime
  const end = allDay
    ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)
    : new Date(start.getTime() + 30 * 60 * 1000)

  return {
    uid: `tr4cka-${task.id}@tr4cka.local`,
    title: task.title,
    description: task.description || "Added from tr4cka",
    start,
    end,
    allDay,
    recurrence: recurrenceRule(task),
    reminder,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  }
}

export function formatUtcDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
}

export function formatFloatingDate(date: Date): string {
  return format(date, "yyyyMMdd'T'HHmmss")
}

export function formatAllDayDate(date: Date): string {
  return format(date, "yyyyMMdd")
}

export function escapeCalendarText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;")
}

export function foldCalendarLine(line: string): string {
  const encoder = new TextEncoder()
  const parts: string[] = []
  let current = ""
  let bytes = 0

  for (const character of line) {
    const characterBytes = encoder.encode(character).length
    if (bytes + characterBytes > 75) {
      parts.push(current)
      current = ` ${character}`
      bytes = 1 + characterBytes
    } else {
      current += character
      bytes += characterBytes
    }
  }
  parts.push(current)
  return parts.join("\r\n")
}

export function eventToIcs(event: CalendarEvent, timestamp: Date = new Date(), sequence = 0): string {
  const lines = [
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${formatUtcDate(timestamp)}`,
    `SEQUENCE:${sequence}`,
  ]

  if (event.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${formatAllDayDate(event.start)}`)
    lines.push(`DTEND;VALUE=DATE:${formatAllDayDate(event.end)}`)
  } else {
    lines.push(`DTSTART:${formatFloatingDate(event.start)}`)
    lines.push(`DTEND:${formatFloatingDate(event.end)}`)
  }

  lines.push(`SUMMARY:${escapeCalendarText(event.title)}`)
  lines.push(`DESCRIPTION:${escapeCalendarText(`${event.description}\n\nManaged by tr4cka. Ticking tr4cka does not change this calendar event.`)}`)
  if (event.recurrence) lines.push(event.recurrence)

  if (event.reminder !== "none") {
    const trigger = event.reminder === "start" ? "PT0M" : event.reminder === "10" ? "-PT10M" : "-PT30M"
    lines.push("BEGIN:VALARM")
    lines.push("ACTION:DISPLAY")
    lines.push(`DESCRIPTION:${escapeCalendarText(event.title)}`)
    lines.push(`TRIGGER:${trigger}`)
    lines.push("END:VALARM")
  }

  lines.push("END:VEVENT")
  return lines.map(foldCalendarLine).join("\r\n")
}

export function tasksToIcs(events: CalendarEvent[], timestamp: Date = new Date(), sequence = 0): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "PRODID:-//tr4cka//Calendar Export//EN",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events.map((event) => eventToIcs(event, timestamp, sequence)),
    "END:VCALENDAR",
  ]
  return `${lines.join("\r\n")}\r\n`
}

export function downloadIcs(filename: string, events: CalendarEvent[]): void {
  const blob = new Blob([tasksToIcs(events)], { type: "text/calendar;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename.endsWith(".ics") ? filename : `${filename}.ics`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export type CalendarProvider = "google" | "apple" | "outlook" | "outlook-work" | "other"

export function googleCalendarUrl(event: CalendarEvent): string {
  const start = event.allDay ? formatAllDayDate(event.start) : formatFloatingDate(event.start)
  const end = event.allDay ? formatAllDayDate(event.end) : formatFloatingDate(event.end)
  const dates = event.allDay ? `${start}/${end}` : `${start}/${end}`
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    details: `${event.description}\n\nAdded from tr4cka.`,
    dates,
    ctz: event.timeZone,
  })
  if (event.recurrence) params.set("recur", event.recurrence)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

function outlookComposeUrl(base: string, event: CalendarEvent): string {
  const toUtcIso = (date: Date) => event.allDay
    ? new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).toISOString()
    : date.toISOString()
  const start = toUtcIso(event.start)
  const end = toUtcIso(event.end)
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: event.title,
    body: `${event.description}\n\nAdded from tr4cka.`,
    startdt: start,
    enddt: end,
    allday: event.allDay ? "true" : "false",
  })
  return `${base}?${params.toString()}`
}

export function outlookCalendarUrl(event: CalendarEvent): string {
  return outlookComposeUrl("https://outlook.live.com/calendar/0/deeplink/compose", event)
}

export function outlookWorkCalendarUrl(event: CalendarEvent): string {
  return outlookComposeUrl("https://outlook.office.com/calendar/0/deeplink/compose", event)
}

export function appleCalendarUrl(event: CalendarEvent): string {
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(tasksToIcs([event]))}`
}
