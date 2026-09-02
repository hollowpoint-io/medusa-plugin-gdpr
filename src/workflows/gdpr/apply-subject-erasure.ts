import {
  createWorkflow,
  WorkflowResponse,
  transform,
} from "@medusajs/framework/workflows-sdk"
import { loadGdprRequestForApplyStep } from "../steps/gdpr-load-request-for-apply"
import { applyGdprErasureStep } from "../steps/gdpr-apply-erasure"
import { recordGdprErasureResultStep } from "../steps/gdpr-record-erasure-result"

export type ApplySubjectErasureInput = {
  requestId: string
  confirmEmail: string
}

export const applySubjectErasureWorkflow = createWorkflow(
  "apply-subject-erasure",
  function (input: ApplySubjectErasureInput) {
    const loaded = loadGdprRequestForApplyStep(input)
    const applyInput = transform({ loaded }, (data) => ({
      requestId: data.loaded.requestId,
      subjectEmail: data.loaded.subjectEmail,
      subjectCustomerId: data.loaded.subjectCustomerId,
      preview: data.loaded.preview,
    }))
    const result = applyGdprErasureStep(applyInput)
    const recordInput = transform({ loaded, result }, (data) => ({
      requestId: data.loaded.requestId,
      result: data.result,
    }))
    const request = recordGdprErasureResultStep(recordInput)
    return new WorkflowResponse(
      transform({ request, result }, (data) => ({
        request: data.request,
        result: data.result,
      })),
    )
  },
)

export default applySubjectErasureWorkflow
