import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { GDPR_MODULE } from "../../../../modules/gdpr"
import type GdprModuleService from "../../../../modules/gdpr/service"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<GdprModuleService>(GDPR_MODULE)
  const request = await service
    .retrieveGdprRequest(req.params.id)
    .catch(() => null)

  if (!request) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `No GDPR request found with id ${req.params.id}`,
    )
  }

  return res.json({ request })
}
