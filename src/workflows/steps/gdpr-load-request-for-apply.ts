import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { GDPR_MODULE } from "../../modules/gdpr"
import type GdprModuleService from "../../modules/gdpr/service"
import { assertApplyAllowed } from "../../lib/assert-apply"
import type { ErasurePreview } from "../../lib/erasure-plan"

export type LoadGdprRequestForApplyInput = {
  requestId: string
  confirmEmail: string
}

export const loadGdprRequestForApplyStep = createStep(
  "load-gdpr-request-for-apply",
  async (input: LoadGdprRequestForApplyInput, { container }) => {
    const service = container.resolve<GdprModuleService>(GDPR_MODULE)
    const request = await service
      .retrieveGdprRequest(input.requestId)
      .catch(() => null)

    assertApplyAllowed(request, input.confirmEmail)

    return new StepResponse({
      requestId: request.id,
      subjectEmail: request.subject_email,
      subjectCustomerId: request.subject_customer_id,
      preview: request.preview as ErasurePreview,
    })
  },
)
