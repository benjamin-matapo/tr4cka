import { describe, expect, it } from "vitest"
import { escapeCalendarText, foldCalendarLine, formatAllDayDate, formatFloatingDate, formatUtcDate, googleCalendarUrl, nextOccurrence, outlookCalendarUrl, outlookWorkCalendarUrl, recurrenceRule, taskToCalendarEvent, tasksToIcs } from "./calendar"
import type { Task } from "@/types"

const task = (overrides: Partial<Task> = {}): Task => ({
  id: "task-1",
  title: "Drink water",
  description: "A: B, C",
  completed: false,
  dueTime: "07:00",
  schedule: "daily",
  startDate: new Date(2026, 2, 28).getTime(),
  createdAt: new Date(2026, 2, 28).getTime(),
  userId: "uid",
  ...overrides,
})

describe("calendar event logic", () => {
  it("uses a 30-minute timed event", () => {
    const event = taskToCalendarEvent(task(), "10", new Date(2026, 2, 28, 6, 0))
    expect(event.allDay).toBe(false)
    expect(event.end.getTime() - event.start.getTime()).toBe(30 * 60 * 1000)
  })

  it("uses an all-day event without a due time", () => {
    const event = taskToCalendarEvent(task({ dueTime: undefined }), "start", new Date(2026, 3, 1, 12))
    expect(event.allDay).toBe(true)
  })

  it("returns daily and weekly recurrence", () => {
    expect(recurrenceRule(task())).toBe("RRULE:FREQ=DAILY")
    expect(recurrenceRule(task({ schedule: "weekly", startDate: new Date(2026, 2, 29).getTime() }))).toBe("RRULE:FREQ=WEEKLY;BYDAY=SU")
    expect(recurrenceRule(task({ schedule: "once" }))).toBeNull()
  })

  it("never returns an occurrence in the past", () => {
    const now = new Date(2026, 11, 31, 8, 0)
    const next = nextOccurrence(task({ startDate: new Date(2026, 11, 31).getTime(), dueTime: "07:00" }), now)
    expect(next.getFullYear()).toBe(2027)
  })

  it("handles month and year boundaries", () => {
    const midnight = nextOccurrence(task({ dueTime: "00:30", startDate: new Date(2026, 11, 31).getTime() }), new Date(2026, 11, 31, 23, 59))
    expect(formatUtcDate(midnight)).toMatch(/^202701/)
  })

  it("uses local floating dates across British Summer Time", () => {
    const date = new Date(2026, 2, 29, 7, 0)
    expect(formatFloatingDate(date)).toBe("20260329T070000")
  })

  it("formats all-day dates locally", () => {
    expect(formatAllDayDate(new Date(2026, 2, 1))).toBe("20260301")
  })

  it("escapes commas, semicolons, slashes and line breaks", () => {
    expect(escapeCalendarText("Work, rest; plan\\nline")).toBe("Work\\, rest\\; plan\\\\nline")
  })

  it("uses CRLF, a VALARM and a stable UID in the calendar file", () => {
    const event = taskToCalendarEvent(task({ title: "Drink, rest; plan" }), "30", new Date(2026, 2, 28, 6))
    const output = tasksToIcs([event], new Date("2026-03-28T06:00:00Z"))
    expect(output).toContain("\r\n")
    expect(output).not.toMatch(/(?<!\r)\n/)
    expect(output).toContain("UID:tr4cka-task-1@tr4cka.local")
    expect(output).toContain("BEGIN:VALARM")
    expect(output).toContain("TRIGGER:-PT30M")
  })

  it("folds long lines at 75 octets", () => {
    const line = `SUMMARY:${"long ".repeat(20)}`
    expect(foldCalendarLine(line).split("\r\n").every((part) => new TextEncoder().encode(part).length <= 75)).toBe(true)
  })

  it("builds provider links with encoded values and recurrence", () => {
    const event = taskToCalendarEvent(task({ title: "Train & rest" }), "10", new Date(2026, 2, 28, 6))
    const google = new URL(googleCalendarUrl(event))
    expect(google.searchParams.get("text")).toBe("Train & rest")
    expect(google.searchParams.get("ctz")).toBe(event.timeZone)
    expect(google.searchParams.get("recur")).toBe("RRULE:FREQ=DAILY")

    const outlook = new URL(outlookCalendarUrl(event))
    expect(outlook.searchParams.get("rru")).toBe("addevent")
    expect(outlook.searchParams.get("subject")).toBe("Train & rest")

    const work = new URL(outlookWorkCalendarUrl(event))
    expect(work.origin).toBe("https://outlook.office.com")

    const timedStart = outlook.searchParams.get("startdt")
    expect(timedStart).toMatch(/T.*Z$/)
    expect(outlook.searchParams.get("allday")).toBe("false")

    const allDay = taskToCalendarEvent(task({ dueTime: undefined }), "start", new Date(2026, 2, 28, 6))
    const allDayOutlook = new URL(outlookCalendarUrl(allDay))
    expect(allDayOutlook.searchParams.get("allday")).toBe("true")
  })
})
