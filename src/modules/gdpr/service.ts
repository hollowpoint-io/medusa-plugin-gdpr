import { MedusaService } from "@medusajs/framework/utils"
import GdprRequest from "./models/gdpr-request"

class GdprModuleService extends MedusaService({
  GdprRequest,
}) {}

export default GdprModuleService
