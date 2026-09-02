import { model } from "@medusajs/framework/utils"

const GdprRequest = model
  .define("gdpr_request", {
    id: model.id().primaryKey(),
    type: model.enum(["export", "erasure"]),
    status: model.enum(["previewed", "completed", "applied", "failed"]),
    subject_email: model.text(),
    subject_customer_id: model.text().nullable(),
    requested_by: model.text().nullable(),
    preview: model.json().nullable(),
    result: model.json().nullable(),
    completed_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["subject_email"] },
    { on: ["type", "status"] },
    { on: ["created_at"] },
  ])

export default GdprRequest
