import { z } from "@medusajs/framework/zod"

export const PostGdprRequestSchema = z.object({
  type: z.enum(["export", "erasure"]),
  email: z.string().trim().email(),
})

export type PostGdprRequestBody = z.infer<typeof PostGdprRequestSchema>

export const PostGdprApplySchema = z.object({
  confirmEmail: z.string().trim().min(1),
})

export type PostGdprApplyBody = z.infer<typeof PostGdprApplySchema>
