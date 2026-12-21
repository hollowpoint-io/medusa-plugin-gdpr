export type GdprSubject = { email: string; customerId?: string | null }

export type ErasureAction = "pseudonymise" | "delete" | "retain"

export type ErasureSurfaceKey =
  | "customer"
  | "customer_address"
  | "order"
  | "order_address"
  | "cart"
  | "cart_address"
  | "auth_identity"
  | "legacy_order"
  | "legacy_order_line"
  | "analytics_event"

export type ErasureSurfaceDef = {
  key: ErasureSurfaceKey
  surface: string
  action: ErasureAction
  fields: string[]
}

const ADDRESS_FIELDS = [
  "first_name",
  "last_name",
  "company",
  "address_1",
  "address_2",
  "city",
  "province",
  "postal_code",
  "phone",
  "metadata",
]

export const ERASURE_SURFACES: ErasureSurfaceDef[] = [
  {
    key: "customer",
    surface: "customer",
    action: "pseudonymise",
    fields: ["email", "first_name", "last_name", "company_name", "phone", "metadata"],
  },
  {
    key: "customer_address",
    surface: "customer_address",
    action: "pseudonymise",
    fields: ADDRESS_FIELDS,
  },
  {
    key: "order",
    surface: "order",
    action: "pseudonymise",
    fields: ["email", "metadata"],
  },
  {
    key: "order_address",
    surface: "order_address",
    action: "pseudonymise",
    fields: ADDRESS_FIELDS,
  },
  {
    key: "cart",
    surface: "cart",
    action: "pseudonymise",
    fields: ["email"],
  },
  {
    key: "cart_address",
    surface: "cart_address",
    action: "pseudonymise",
    fields: ADDRESS_FIELDS,
  },
  {
    key: "auth_identity",
    surface: "auth_identity",
    action: "pseudonymise",
    fields: ["entity_id", "user_metadata"],
  },
  {
    key: "legacy_order",
    surface: "legacy_order",
    action: "pseudonymise",
    fields: ["customer_email"],
  },
  {
    key: "legacy_order_line",
    surface: "legacy_order_line",
    action: "retain",
    fields: [],
  },
  {
    key: "analytics_event",
    surface: "analytics_event",
    action: "delete",
    fields: ["*"],
  },
]

export const RETAINED_RATIONALE: string[] = [
  "Order and legacy-order financial fields (totals, discounts, shipping, tax, line items) and every date are retained.",
  "legacy_order_line rows are retained in full: they hold SKU/title/price/quantity snapshots, not personal data.",
  "country_code is retained on every address surface as jurisdiction evidence.",
  "Analytics events are included only when an analytics hook is registered; otherwise the surface reports zero.",
]

export type SurfaceCounts = Partial<Record<ErasureSurfaceKey, number>>

export type ErasurePreviewSurface = {
  surface: string
  matched: number
  action: ErasureAction
  fields: string[]
}

export type ErasurePreview = {
  subject: GdprSubject
  surfaces: ErasurePreviewSurface[]
  retained: string[]
}

export function buildErasurePreview(
  subject: GdprSubject,
  counts: SurfaceCounts,
): ErasurePreview {
  const surfaces: ErasurePreviewSurface[] = ERASURE_SURFACES.map((def) => ({
    surface: def.surface,
    matched: counts[def.key] ?? 0,
    action: def.action,
    fields: def.fields,
  }))

  return {
    subject,
    surfaces,
    retained: RETAINED_RATIONALE,
  }
}

export type SurfaceUpdateCounts = Partial<Record<ErasureSurfaceKey, number>>
export type SurfaceErrors = Partial<Record<ErasureSurfaceKey, string>>

export type ErasureResult = ErasurePreview & {
  appliedAt: string
  changed: Array<{ surface: string; updated: number }>
  errors: Array<{ surface: string; message: string }>
}

export function buildErasureResult(
  preview: ErasurePreview,
  updates: SurfaceUpdateCounts,
  errors: SurfaceErrors,
  appliedAt: string,
): ErasureResult {
  const changed = ERASURE_SURFACES.filter((def) => def.action !== "retain").map(
    (def) => ({
      surface: def.surface,
      updated: updates[def.key] ?? 0,
    }),
  )

  const errorList = ERASURE_SURFACES.reduce<
    Array<{ surface: string; message: string }>
  >((acc, def) => {
    const message = errors[def.key]
    if (message) {
      acc.push({ surface: def.surface, message })
    }
    return acc
  }, [])

  return {
    subject: preview.subject,
    surfaces: preview.surfaces,
    retained: preview.retained,
    appliedAt,
    changed,
    errors: errorList,
  }
}
