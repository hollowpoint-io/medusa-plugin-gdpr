import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { GDPR_MODULE } from "../../../modules/gdpr"
import type GdprModuleService from "../../../modules/gdpr/service"
import { exportSubjectDataWorkflow } from "../../../workflows/gdpr/export-subject-data"
import { eraseSubjectDataWorkflow } from "../../../workflows/gdpr/erase-subject-data"
import type { PostGdprRequestBody } from "./validators"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const email = typeof req.query.email === "string" ? req.query.email.trim() : undefined
  const type = typeof req.query.type === "string" ? req.query.type : undefined
  const status = typeof req.query.status === "string" ? req.query.status : undefined
  const limit = Math.min(
    Math.max(parseInt(String(req.query.limit ?? ""), 10) || 20, 1),
    100,
  )
  const offset = Math.max(parseInt(String(req.query.offset ?? ""), 10) || 0, 0)

  const filters: Record<string, unknown> = {}
  if (email) {
    filters.subject_email = email.toLowerCase()
  }
  if (type === "export" || type === "erasure") {
    filters.type = type
  }
  if (status) {
    filters.status = status
  }

  const service = req.scope.resolve<GdprModuleService>(GDPR_MODULE)
  const [requests, count] = await service.listAndCountGdprRequests(filters, {
    take: limit,
    skip: offset,
    order: { created_at: "DESC" },
  })

  return res.json({ requests, count, limit, offset })
}

export async function POST(
  req: AuthenticatedMedusaRequest<PostGdprRequestBody>,
  res: MedusaResponse,
) {
  const { type, email } = req.validatedBody
  const requestedBy = req.auth_context.actor_id ?? null

  if (type === "export") {
    const { result } = await exportSubjectDataWorkflow(req.scope).run({
      input: { email, requestedBy },
    })
    return res.status(201).json({ request: result.request })
  }

  const { result } = await eraseSubjectDataWorkflow(req.scope).run({
    input: { email, requestedBy },
  })
  return res.status(201).json({ request: result.request })
}
