import {
  createWorkflow,
  WorkflowResponse,
  transform,
} from "@medusajs/framework/workflows-sdk"
import { resolveGdprSubjectStep } from "../steps/gdpr-resolve-subject"
import { previewGdprErasureStep } from "../steps/gdpr-preview-erasure"
import { createGdprRequestStep } from "../steps/gdpr-create-request"

export type EraseSubjectDataInput = {
  email: string
  requestedBy: string | null
}

export const eraseSubjectDataWorkflow = createWorkflow(
  "erase-subject-data",
  function (input: EraseSubjectDataInput) {
    const subject = resolveGdprSubjectStep({ email: input.email })
    const previewInput = transform({ subject }, (data) => ({
      email: data.subject.email,
      customerId: data.subject.customerId,
    }))
    const preview = previewGdprErasureStep(previewInput)
    const requestInput = transform({ input, subject, preview }, (data) => ({
      type: "erasure" as const,
      status: "previewed" as const,
      subject_email: data.subject.email,
      subject_customer_id: data.subject.customerId,
      requested_by: data.input.requestedBy,
      preview: data.preview as unknown as Record<string, unknown>,
    }))
    const request = createGdprRequestStep(requestInput)
    return new WorkflowResponse(
      transform({ request, preview }, (data) => ({
        request: data.request,
        preview: data.preview,
      })),
    )
  },
)

export default eraseSubjectDataWorkflow
