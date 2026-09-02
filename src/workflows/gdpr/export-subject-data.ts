import {
  createWorkflow,
  WorkflowResponse,
  transform,
} from "@medusajs/framework/workflows-sdk"
import { resolveGdprSubjectStep } from "../steps/gdpr-resolve-subject"
import { exportGdprSubjectStep } from "../steps/gdpr-export-subject"
import { createGdprRequestStep } from "../steps/gdpr-create-request"

export type ExportSubjectDataInput = {
  email: string
  requestedBy: string | null
}

export const exportSubjectDataWorkflow = createWorkflow(
  "export-subject-data",
  function (input: ExportSubjectDataInput) {
    const subject = resolveGdprSubjectStep({ email: input.email })
    const timestamps = transform({ input }, () => {
      const now = new Date()
      return { generatedAt: now.toISOString(), completedAt: now }
    })
    const exportInput = transform({ subject, timestamps }, (data) => ({
      email: data.subject.email,
      customerId: data.subject.customerId,
      generatedAt: data.timestamps.generatedAt,
    }))
    const bundle = exportGdprSubjectStep(exportInput)
    const requestInput = transform(
      { input, subject, bundle, timestamps },
      (data) => ({
        type: "export" as const,
        status: "completed" as const,
        subject_email: data.subject.email,
        subject_customer_id: data.subject.customerId,
        requested_by: data.input.requestedBy,
        result: data.bundle as unknown as Record<string, unknown>,
        completed_at: data.timestamps.completedAt,
      }),
    )
    const request = createGdprRequestStep(requestInput)
    return new WorkflowResponse(
      transform({ request, bundle }, (data) => ({
        request: data.request,
        bundle: data.bundle,
      })),
    )
  },
)

export default exportSubjectDataWorkflow
