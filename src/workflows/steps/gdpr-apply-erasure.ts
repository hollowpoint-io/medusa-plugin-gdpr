import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { applyErasure } from "../../lib/gdpr-sql"
import {
  buildErasureResult,
  type ErasurePreview,
} from "../../lib/erasure-plan"

export type ApplyGdprErasureInput = {
  requestId: string
  subjectEmail: string
  subjectCustomerId: string | null
  preview: ErasurePreview
}

export const applyGdprErasureStep = createStep(
  "apply-gdpr-erasure",
  async (input: ApplyGdprErasureInput, { container }) => {
    const { updates, errors } = await applyErasure(
      container,
      { email: input.subjectEmail, customerId: input.subjectCustomerId },
      input.requestId,
    )
    return new StepResponse(
      buildErasureResult(
        input.preview,
        updates,
        errors,
        new Date().toISOString(),
      ),
    )
  },
)
