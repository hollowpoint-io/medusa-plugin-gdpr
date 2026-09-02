import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { GDPR_MODULE } from "../../modules/gdpr"
import type GdprModuleService from "../../modules/gdpr/service"
import type { ErasureResult } from "../../lib/erasure-plan"

export type RecordGdprErasureResultInput = {
  requestId: string
  result: ErasureResult
}

export const recordGdprErasureResultStep = createStep(
  "record-gdpr-erasure-result",
  async (input: RecordGdprErasureResultInput, { container }) => {
    const service = container.resolve<GdprModuleService>(GDPR_MODULE)
    const request = await service.updateGdprRequests({
      id: input.requestId,
      status: "applied",
      result: input.result as unknown as Record<string, unknown>,
      completed_at: new Date(),
    })
    return new StepResponse(request)
  },
)
