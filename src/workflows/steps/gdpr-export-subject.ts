import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { buildExportBundle } from "../../lib/export"
import { fetchExportData } from "../../lib/gdpr-sql"

export type ExportGdprSubjectInput = {
  email: string
  customerId: string | null
  generatedAt: string
}

export const exportGdprSubjectStep = createStep(
  "export-gdpr-subject",
  async (input: ExportGdprSubjectInput, { container }) => {
    const raw = await fetchExportData(container, {
      email: input.email,
      customerId: input.customerId,
    })
    return new StepResponse(
      buildExportBundle(
        { email: input.email, customerId: input.customerId },
        raw,
        input.generatedAt,
      ),
    )
  },
)
