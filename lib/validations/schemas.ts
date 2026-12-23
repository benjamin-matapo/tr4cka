import { z } from "zod"

export const taskSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Title too long"),
  description: z.string().max(1000).optional(),
  dueTime: z.string().optional(),
  recurring: z.enum(["none", "daily", "weekly", "custom"]),
  customInterval: z.number().min(1).optional(),
  recurrenceDays: z.array(z.number().min(0).max(6)).optional(),
  recurrenceDates: z.array(z.string()).optional(),
  groupId: z.string().optional(),
})

export const groupSchema = z.object({
  name: z.string().min(1, "Name is required").max(50),
  color: z.string().regex(/^bg-[a-z]+-[0-9]{3}$/, "Invalid color format"),
})

export type TaskFormData = z.infer<typeof taskSchema>
export type GroupFormData = z.infer<typeof groupSchema>
