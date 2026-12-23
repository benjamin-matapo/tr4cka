import { describe, expect, it } from "vitest"
import { formatAllDayDate, formatFloatingDate, formatUtcDate, nextOccurrence, recurrenceRule, taskToCalendarEvent } from "./calendar"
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
})
