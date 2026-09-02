import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { GDPR_MODULE } from "../../modules/gdpr"
import type GdprModuleService from "../../modules/gdpr/service"

export type GdprRequestType = "export" | "erasure"
export type GdprRequestStatus = "previewed" | "completed" | "applied" | "failed"

export type CreateGdprRequestInput = {
  type: GdprRequestType
  status: GdprRequestStatus
  subject_email: string
  subject_customer_id: string | null
  requested_by: string | null
  preview?: Record<string, unknown> | null
  result?: Record<string, unknown> | null
  completed_at?: Date | null
}

export const createGdprRequestStep = createStep(
  "create-gdpr-request",
  async (input: CreateGdprRequestInput, { container }) => {
    const service = container.resolve<GdprModuleService>(GDPR_MODULE)
    const request = await service.createGdprRequests({
      type: input.type,
      status: input.status,
      subject_email: input.subject_email,
      subject_customer_id: input.subject_customer_id,
      requested_by: input.requested_by,
      preview: input.preview ?? null,
      result: input.result ?? null,
      completed_at: input.completed_at ?? null,
    })
    return new StepResponse(request, request.id)
  },
  async (id, { container }) => {
    if (!id) return
    const service = container.resolve<GdprModuleService>(GDPR_MODULE)
    await service.deleteGdprRequests(id)
  },
)
