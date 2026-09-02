import { MedusaError } from "@medusajs/framework/utils"
import { emailsMatch } from "./pseudonymise"
import type { ErasurePreview } from "./erasure-plan"

export type GdprRequestLike = {
  id: string
  type: string
  status: string
  subject_email: string
  subject_customer_id: string | null
  preview: ErasurePreview | Record<string, unknown> | null
}

export function assertApplyAllowed(
  request: GdprRequestLike | null,
  confirmEmail: string,
): asserts request is GdprRequestLike {
  if (!request) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "No GDPR request found",
    )
  }
  if (request.type !== "erasure") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Only an erasure request can be applied. This request is an export.",
    )
  }
  if (request.status !== "previewed" && request.status !== "applied") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `This request is "${request.status}" and cannot be applied. Create a new erasure request to get a fresh preview.`,
    )
  }
  if (!emailsMatch(confirmEmail, request.subject_email)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "The typed email does not match this request's subject email exactly. Erasure is irreversible — re-check and try again.",
    )
  }
}
