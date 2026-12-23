import { describe, expect, it } from "vitest"
import { addLocalDays, parseDateKey, toDateKey } from "./dates"
import {
  buildDayRecord,
  completionRate,
  currentStreak,
  missingDates,
  STREAK_THRESHOLD,
  tasksForDate,
} from "./progress"
import type { Task } from "@/types"

const task = (overrides: Partial<Task> = {}): Task => ({
  id: "task-1",
  title: "Test task",
  completed: false,
  schedule: "daily",
  startDate: parseDateKey("2026-01-01").getTime(),
  createdAt: parseDateKey("2026-01-01").getTime(),
  userId: "uid",
  ...overrides,
})

describe("local dates", () => {
  it("uses local date keys without UTC conversion", () => {
    const date = new Date(2026, 2, 29, 23, 30)
    expect(toDateKey(date)).toBe("2026-03-29")
  })

  it("crosses month and year boundaries", () => {
    expect(addLocalDays("2026-12-31", 1)).toBe("2027-01-01")
    expect(addLocalDays("2024-02-28", 1)).toBe("2024-02-29")
  })

  it("handles a British Summer Time change", () => {
    const before = parseDateKey("2026-03-28")
    const after = parseDateKey("2026-03-30")
    expect(toDateKey(before)).toBe("2026-03-28")
    expect(toDateKey(after)).toBe("2026-03-30")
  })
})

describe("scheduling", () => {
  it("starts a new day unticked", () => {
    const record = buildDayRecord("uid", parseDateKey("2026-01-02"), [task()], [])
    expect(record.items["task-1"]).toEqual({ title: "Test task", done: false })
  })

  it("includes a weekly task on the start weekday only", () => {
    const weekly = task({
      schedule: "weekly",
      startDate: parseDateKey("2026-01-05").getTime(),
      createdAt: parseDateKey("2026-01-05").getTime(),
    })
    expect(tasksForDate([weekly], parseDateKey("2026-01-12"))).toHaveLength(1)
    expect(tasksForDate([weekly], parseDateKey("2026-01-13"))).toHaveLength(0)
  })

  it("carries a one-off task over until it is done", () => {
    const once = task({ schedule: "once", completedOn: null })
    expect(tasksForDate([once], parseDateKey("2026-01-02"))).toHaveLength(1)
    const completed = task({ schedule: "once", completedOn: "2026-01-02" })
    expect(tasksForDate([completed], parseDateKey("2026-01-01"))).toHaveLength(1)
    expect(tasksForDate([completed], parseDateKey("2026-01-02"))).toHaveLength(1)
    expect(tasksForDate([completed], parseDateKey("2026-01-03"))).toHaveLength(0)
  })

  it("includes a custom task only on selected weekdays", () => {
    const custom = task({
      schedule: "custom",
      recurrenceDays: [1, 3, 5],
    })
    expect(tasksForDate([custom], parseDateKey("2026-01-05"))).toHaveLength(1)
    expect(tasksForDate([custom], parseDateKey("2026-01-06"))).toHaveLength(0)
  })

  it("includes a custom task only on selected dates", () => {
    const custom = task({
      schedule: "custom",
      recurrenceDates: ["2026-01-10", "2026-01-12"],
    })
    expect(tasksForDate([custom], parseDateKey("2026-01-10"))).toHaveLength(1)
    expect(tasksForDate([custom], parseDateKey("2026-01-11"))).toHaveLength(0)
  })
})

describe("progress", () => {
  it("returns missing dates and caps the backfill", () => {
    expect(missingDates("2026-12-29", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ])
    expect(missingDates("2026-01-01", "2027-01-01", 2)).toEqual([
      "2026-01-02",
      "2026-01-03",
    ])
  })

  it("uses 75 percent as the streak threshold", () => {
    expect(STREAK_THRESHOLD).toBe(75)
    expect(completionRate(3, 4)).toBe(75)
  })

  it("counts completed streak days and skips days with no scheduled tasks", () => {
    const records = [
      { date: "2026-04-08", totalTasks: 0, completedTasks: 0 },
      { date: "2026-04-09", totalTasks: 4, completedTasks: 3 },
      { date: "2026-04-10", totalTasks: 4, completedTasks: 4 },
      { date: "2026-04-11", totalTasks: 4, completedTasks: 2 },
    ]
    expect(currentStreak(records, "2026-04-11")).toBe(2)
  })

  it("does not break a streak while today's progress is below 75 percent", () => {
    const records = [
      { date: "2026-04-09", totalTasks: 4, completedTasks: 3 },
      { date: "2026-04-10", totalTasks: 4, completedTasks: 4 },
      { date: "2026-04-11", totalTasks: 4, completedTasks: 2 },
    ]
    expect(currentStreak(records, "2026-04-11")).toBe(2)
  })

  it("breaks a streak after a missed finished day", () => {
    const records = [
      { date: "2026-04-08", totalTasks: 4, completedTasks: 3 },
      { date: "2026-04-09", totalTasks: 4, completedTasks: 1 },
      { date: "2026-04-10", totalTasks: 4, completedTasks: 4 },
    ]
    expect(currentStreak(records, "2026-04-10")).toBe(1)
  })
})
