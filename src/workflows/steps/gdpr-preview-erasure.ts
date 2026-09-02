import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { buildErasurePreview } from "../../lib/erasure-plan"
import { countErasureMatches } from "../../lib/gdpr-sql"

export type PreviewGdprErasureInput = {
  email: string
  customerId: string | null
}

export const previewGdprErasureStep = createStep(
  "preview-gdpr-erasure",
  async (input: PreviewGdprErasureInput, { container }) => {
    const counts = await countErasureMatches(container, {
      email: input.email,
      customerId: input.customerId,
    })
    return new StepResponse(
      buildErasurePreview(
        { email: input.email, customerId: input.customerId },
        counts,
      ),
    )
  },
)
