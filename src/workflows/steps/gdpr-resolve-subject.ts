import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import { normalizeEmail } from "../../lib/pseudonymise"
import { resolveSubjectCustomer } from "../../lib/gdpr-sql"

export type ResolveGdprSubjectInput = { email: string }

export const resolveGdprSubjectStep = createStep(
  "resolve-gdpr-subject",
  async (input: ResolveGdprSubjectInput, { container }) => {
    const normalized = normalizeEmail(input.email)
    if (!normalized) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A valid subject email is required.",
      )
    }
    const subject = await resolveSubjectCustomer(container, normalized)
    return new StepResponse(subject)
  },
)
