import {
  applyErasureToCustomerRow,
  emailsMatch,
  isRedactedEmail,
  redactedEmail,
  REDACTED_NAME,
} from "../pseudonymise"
import {
  ERASURE_SURFACES,
  buildErasurePreview,
  buildErasureResult,
} from "../erasure-plan"
import { assertApplyAllowed } from "../assert-apply"
import { buildExportBundle } from "../export"

const SUBJECT = { email: "person@example.com", customerId: "cus_123" }

describe("erasure preview and apply", () => {
  it("builds a preview covering core and hook surfaces", () => {
    const preview = buildErasurePreview(SUBJECT, {
      customer: 1,
      customer_address: 2,
      order: 3,
      legacy_order: 4,
      legacy_order_line: 8,
      analytics_event: 5,
    })
    expect(preview.surfaces).toHaveLength(ERASURE_SURFACES.length)
    expect(preview.surfaces.find((s) => s.surface === "customer")?.matched).toBe(1)
    expect(preview.surfaces.find((s) => s.surface === "legacy_order")?.action).toBe(
      "pseudonymise",
    )
    expect(
      preview.surfaces.find((s) => s.surface === "legacy_order_line")?.action,
    ).toBe("retain")
  })

  it("pseudonymises a customer row and retains the financial identity of the request", () => {
    const applied = applyErasureToCustomerRow(
      { id: "cus_123", email: "person@example.com", first_name: "Ada" },
      "gdpr_req_1",
    )
    expect(applied.changed).toBe(true)
    expect(applied.row.email).toBe(redactedEmail("gdpr_req_1"))
    expect(isRedactedEmail(applied.row.email)).toBe(true)
    expect(applied.row.first_name).toBe(REDACTED_NAME)
    expect(applyErasureToCustomerRow(applied.row, "gdpr_req_2").changed).toBe(
      false,
    )
  })

  it("requires a typed email match before apply", () => {
    const request = {
      id: "gdpr_req_1",
      type: "erasure",
      status: "previewed",
      subject_email: "person@example.com",
      subject_customer_id: "cus_123",
      preview: buildErasurePreview(SUBJECT, { customer: 1 }),
    }
    expect(() => assertApplyAllowed(request, "other@example.com")).toThrow(
      /typed email/,
    )
    expect(() => assertApplyAllowed(request, "Person@Example.com")).not.toThrow()
    expect(emailsMatch("Person@Example.com", request.subject_email)).toBe(true)
  })

  it("keeps financial order rows in the export bundle", () => {
    const bundle = buildExportBundle(
      SUBJECT,
      {
        customer: { id: "cus_123", email: "person@example.com" },
        addresses: [{ id: "addr_1", customer_id: "cus_123" }],
        orders: [
          {
            id: "ord_1",
            customer_id: "cus_123",
            email: "person@example.com",
            total: 12.5,
          },
        ],
        orderAddresses: [],
        legacyOrders: [
          {
            id: "leg_1",
            medusa_customer_id: "cus_123",
            customer_email: "person@example.com",
            total_price: 9,
          },
        ],
        legacyLineItems: [{ id: "ll_1", legacy_order_id: "leg_1", title: "Widget" }],
        analyticsEventCount: 2,
      },
      "2026-09-02T00:00:00.000Z",
    )
    expect(bundle.orders[0].total).toBe(12.5)
    expect(bundle.legacyOrders).toHaveLength(1)
    expect(bundle.analytics.linkedOrderEventCount).toBe(2)
  })

  it("records apply counts without dropping retained surfaces", () => {
    const preview = buildErasurePreview(SUBJECT, { customer: 1, order: 2 })
    const result = buildErasureResult(
      preview,
      { customer: 1, order: 2 },
      {},
      "2026-09-02T00:00:00.000Z",
    )
    expect(result.changed.find((row) => row.surface === "customer")?.updated).toBe(1)
    expect(result.surfaces.find((row) => row.surface === "legacy_order_line")?.action).toBe(
      "retain",
    )
  })
})
