import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { applySubjectErasureWorkflow } from "../../../../../workflows/gdpr/apply-subject-erasure"
import type { PostGdprApplyBody } from "../../validators"

export async function POST(
  req: AuthenticatedMedusaRequest<PostGdprApplyBody>,
  res: MedusaResponse,
) {
  const { result } = await applySubjectErasureWorkflow(req.scope).run({
    input: { requestId: req.params.id, confirmEmail: req.validatedBody.confirmEmail },
  })
  return res.json({ request: result.request, result: result.result })
}
