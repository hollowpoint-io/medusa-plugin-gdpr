import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import {
  REDACTED_NAME,
  isAddressAlreadyRedacted,
  isRedactedEmail,
  normalizeEmail,
  redactedAddressFields,
  redactedEmail,
  wouldChangeCount,
} from "./pseudonymise"
import type { ErasureSurfaceKey, SurfaceCounts, SurfaceErrors, SurfaceUpdateCounts } from "./erasure-plan"
import type { RawSubjectRows } from "./export"
import { HOOK_NAMES, getPluginHook } from "./plugin-hooks"

export type ResolvedSubject = { email: string; customerId: string | null }

type Row = Record<string, unknown>

export type GdprLegacyHook = {
  exportForSubject: (input: ResolvedSubject) => Promise<{ orders: Row[]; lines: Row[] }>
  previewErasure: (input: ResolvedSubject) => Promise<{
    orderCount: number
    lineCount: number
    alreadyRedacted: number
  }>
  applyErasure: (input: ResolvedSubject & { redactedEmail: string }) => Promise<{ updated: number }>
}

export type GdprAnalyticsHook = {
  exportForSubject: (input: { orderIds: string[] }) => Promise<{ linkedOrderEventCount: number }>
  applyErasure: (input: { orderIds: string[] }) => Promise<{ deleted: number }>
}

const uniqueIds = (ids: unknown[]): string[] =>
  Array.from(
    new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0)),
  )

const METADATA_PII_STRIP_SQL = `(
  SELECT COALESCE(jsonb_object_agg(key, value), '{}'::jsonb)
  FROM jsonb_each(COALESCE(metadata, '{}'::jsonb))
  WHERE key NOT LIKE 'shopify\\_%' ESCAPE '\\'
    AND key NOT LIKE 'av\\_%' ESCAPE '\\'
    AND key NOT LIKE 'risk\\_%' ESCAPE '\\'
    AND key NOT IN ('date_of_birth')
)`

export async function resolveSubjectCustomer(
  container: MedusaContainer,
  email: string,
): Promise<ResolvedSubject> {
  const normalized = normalizeEmail(email)
  if (!normalized) {
    return { email: "", customerId: null }
  }

  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const row = await knex("customer")
    .select("id")
    .whereRaw("lower(email) = ?", [normalized])
    .whereNull("deleted_at")
    .first()

  return { email: normalized, customerId: row?.id ?? null }
}

async function fetchLinkedAddressRows(
  knex: any,
  table: string,
  linkedIds: string[],
  customerId: string | null,
  hasDeletedAt: boolean,
): Promise<Row[]> {
  if (!linkedIds.length && !customerId) {
    return []
  }

  let qb = knex(table).select("id", "first_name")

  if (linkedIds.length && customerId) {
    qb = qb.where(function (this: any) {
      this.whereIn("id", linkedIds).orWhere("customer_id", customerId)
    })
  } else if (linkedIds.length) {
    qb = qb.whereIn("id", linkedIds)
  } else {
    qb = qb.where("customer_id", customerId)
  }

  if (hasDeletedAt) {
    qb = qb.whereNull("deleted_at")
  }

  return qb
}

async function gatherSubjectRows(knex: any, subject: ResolvedSubject) {
  const { customerId, email: subjectEmail } = subject

  const customerRows: Row[] = await knex("customer")
    .select("id", "email")
    .where(function (this: any) {
      if (customerId) this.where("id", customerId)
      this.orWhereRaw("lower(email) = ?", [subjectEmail])
    })
    .whereNull("deleted_at")

  const customerAddressRows: Row[] = customerId
    ? await knex("customer_address").select("id", "first_name").where("customer_id", customerId)
    : []

  const orderRows: Row[] = await knex("order")
    .select("id", "email", "shipping_address_id", "billing_address_id")
    .where(function (this: any) {
      if (customerId) this.where("customer_id", customerId)
      this.orWhereRaw("lower(email) = ?", [subjectEmail])
    })
    .whereNull("deleted_at")

  const orderAddressIds = uniqueIds(
    orderRows.flatMap((r) => [r.shipping_address_id, r.billing_address_id]),
  )
  const orderAddressRows: Row[] = await fetchLinkedAddressRows(
    knex,
    "order_address",
    orderAddressIds,
    customerId,
    false,
  )

  const cartRows: Row[] = await knex("cart")
    .select("id", "email", "shipping_address_id", "billing_address_id")
    .where(function (this: any) {
      if (customerId) this.where("customer_id", customerId)
      this.orWhereRaw("lower(email) = ?", [subjectEmail])
    })
    .whereNull("deleted_at")

  const cartAddressIds = uniqueIds(
    cartRows.flatMap((r) => [r.shipping_address_id, r.billing_address_id]),
  )
  const cartAddressRows: Row[] = await fetchLinkedAddressRows(
    knex,
    "cart_address",
    cartAddressIds,
    customerId,
    true,
  )

  let authIdentityRows: Row[] = []
  try {
    const hasProviderTable = await knex.schema.hasTable("provider_identity")
    if (hasProviderTable) {
      authIdentityRows = await knex("provider_identity")
        .select("id", "entity_id")
        .whereRaw("lower(entity_id) = ?", [subjectEmail])
    }
  } catch {
    authIdentityRows = []
  }

  return {
    customerRows,
    customerAddressRows,
    orderRows,
    orderAddressRows,
    cartRows,
    cartAddressRows,
    authIdentityRows,
  }
}

export async function countErasureMatches(
  container: MedusaContainer,
  subject: ResolvedSubject,
): Promise<SurfaceCounts> {
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const rows = await gatherSubjectRows(knex, subject)
  const legacy = getPluginHook<GdprLegacyHook>(HOOK_NAMES.gdprLegacy)
  const analytics = getPluginHook<GdprAnalyticsHook>(HOOK_NAMES.gdprAnalytics)
  const orderIds = rows.orderRows.map((r) => r.id as string)

  const legacyPreview = legacy
    ? await legacy.previewErasure(subject)
    : { orderCount: 0, lineCount: 0, alreadyRedacted: 0 }
  const analyticsPreview = analytics
    ? await analytics.exportForSubject({ orderIds })
    : { linkedOrderEventCount: 0 }

  return {
    customer: wouldChangeCount(
      rows.customerRows.length,
      rows.customerRows.filter((r) => isRedactedEmail(r.email)).length,
    ),
    customer_address: wouldChangeCount(
      rows.customerAddressRows.length,
      rows.customerAddressRows.filter(isAddressAlreadyRedacted).length,
    ),
    order: wouldChangeCount(
      rows.orderRows.length,
      rows.orderRows.filter((r) => isRedactedEmail(r.email)).length,
    ),
    order_address: wouldChangeCount(
      rows.orderAddressRows.length,
      rows.orderAddressRows.filter(isAddressAlreadyRedacted).length,
    ),
    cart: wouldChangeCount(
      rows.cartRows.length,
      rows.cartRows.filter((r) => isRedactedEmail(r.email)).length,
    ),
    cart_address: wouldChangeCount(
      rows.cartAddressRows.length,
      rows.cartAddressRows.filter(isAddressAlreadyRedacted).length,
    ),
    auth_identity: wouldChangeCount(
      rows.authIdentityRows.length,
      rows.authIdentityRows.filter((r) => isRedactedEmail(r.entity_id)).length,
    ),
    legacy_order: wouldChangeCount(
      legacyPreview.orderCount,
      legacyPreview.alreadyRedacted,
    ),
    legacy_order_line: legacyPreview.lineCount,
    analytics_event: analyticsPreview.linkedOrderEventCount,
  }
}

async function runSurface(
  key: ErasureSurfaceKey,
  updates: SurfaceUpdateCounts,
  errors: SurfaceErrors,
  fn: () => Promise<number>,
) {
  try {
    updates[key] = await fn()
  } catch (error) {
    updates[key] = 0
    errors[key] = error instanceof Error ? error.message : String(error ?? "Unknown error")
  }
}

export async function applyErasure(
  container: MedusaContainer,
  subject: ResolvedSubject,
  gdprRequestId: string,
): Promise<{ updates: SurfaceUpdateCounts; errors: SurfaceErrors }> {
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const rows = await gatherSubjectRows(knex, subject)
  const targetEmail = redactedEmail(gdprRequestId)
  const updates: SurfaceUpdateCounts = {}
  const errors: SurfaceErrors = {}
  const orderIds = rows.orderRows.map((r) => r.id as string)

  await runSurface("customer", updates, errors, async () => {
    const ids = rows.customerRows
      .filter((r) => !isRedactedEmail(r.email))
      .map((r) => r.id as string)
    if (!ids.length) return 0
    return knex("customer").whereIn("id", ids).update({
      email: targetEmail,
      first_name: REDACTED_NAME,
      last_name: REDACTED_NAME,
      company_name: REDACTED_NAME,
      phone: null,
      metadata: knex.raw(METADATA_PII_STRIP_SQL),
      updated_at: knex.fn.now(),
    })
  })

  await runSurface("customer_address", updates, errors, async () => {
    const ids = rows.customerAddressRows
      .filter((r) => !isAddressAlreadyRedacted(r))
      .map((r) => r.id as string)
    if (!ids.length) return 0
    return knex("customer_address")
      .whereIn("id", ids)
      .update({
        ...redactedAddressFields(),
        metadata: knex.raw(METADATA_PII_STRIP_SQL),
        updated_at: knex.fn.now(),
      })
  })

  await runSurface("order", updates, errors, async () => {
    const ids = rows.orderRows
      .filter((r) => !isRedactedEmail(r.email))
      .map((r) => r.id as string)
    if (!ids.length) return 0
    return knex("order").whereIn("id", ids).update({
      email: targetEmail,
      metadata: knex.raw(METADATA_PII_STRIP_SQL),
      updated_at: knex.fn.now(),
    })
  })

  await runSurface("order_address", updates, errors, async () => {
    const ids = rows.orderAddressRows
      .filter((r) => !isAddressAlreadyRedacted(r))
      .map((r) => r.id as string)
    if (!ids.length) return 0
    return knex("order_address")
      .whereIn("id", ids)
      .update({
        ...redactedAddressFields(),
        metadata: knex.raw(METADATA_PII_STRIP_SQL),
        updated_at: knex.fn.now(),
      })
  })

  await runSurface("cart", updates, errors, async () => {
    const ids = rows.cartRows
      .filter((r) => !isRedactedEmail(r.email))
      .map((r) => r.id as string)
    if (!ids.length) return 0
    return knex("cart").whereIn("id", ids).update({
      email: targetEmail,
      updated_at: knex.fn.now(),
    })
  })

  await runSurface("cart_address", updates, errors, async () => {
    const ids = rows.cartAddressRows
      .filter((r) => !isAddressAlreadyRedacted(r))
      .map((r) => r.id as string)
    if (!ids.length) return 0
    return knex("cart_address")
      .whereIn("id", ids)
      .update({
        ...redactedAddressFields(),
        metadata: knex.raw(METADATA_PII_STRIP_SQL),
        updated_at: knex.fn.now(),
      })
  })

  await runSurface("auth_identity", updates, errors, async () => {
    const ids = rows.authIdentityRows
      .filter((r) => !isRedactedEmail(r.entity_id))
      .map((r) => r.id as string)
    if (!ids.length) return 0
    return knex("provider_identity")
      .whereIn("id", ids)
      .update({
        entity_id: targetEmail,
        user_metadata: {},
        updated_at: knex.fn.now(),
      })
  })

  const legacy = getPluginHook<GdprLegacyHook>(HOOK_NAMES.gdprLegacy)
  await runSurface("legacy_order", updates, errors, async () => {
    if (!legacy) return 0
    const result = await legacy.applyErasure({
      ...subject,
      redactedEmail: targetEmail,
    })
    return result.updated
  })

  const analytics = getPluginHook<GdprAnalyticsHook>(HOOK_NAMES.gdprAnalytics)
  await runSurface("analytics_event", updates, errors, async () => {
    if (!analytics || !orderIds.length) return 0
    const result = await analytics.applyErasure({ orderIds })
    return result.deleted
  })

  return { updates, errors }
}

export async function fetchExportData(
  container: MedusaContainer,
  subject: ResolvedSubject,
): Promise<RawSubjectRows> {
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const { customerId, email: subjectEmail } = subject

  const customer = await knex("customer")
    .select("*")
    .where(function (this: any) {
      if (customerId) this.where("id", customerId)
      this.orWhereRaw("lower(email) = ?", [subjectEmail])
    })
    .whereNull("deleted_at")
    .first()

  const addresses: Row[] = customerId
    ? await knex("customer_address").select("*").where("customer_id", customerId)
    : []

  const orders: Row[] = await knex("order")
    .select("*")
    .where(function (this: any) {
      if (customerId) this.where("customer_id", customerId)
      this.orWhereRaw("lower(email) = ?", [subjectEmail])
    })
    .whereNull("deleted_at")

  const orderAddressIds = uniqueIds(
    orders.flatMap((o) => [o.shipping_address_id, o.billing_address_id]),
  )
  const orderAddresses: Row[] = orderAddressIds.length
    ? await knex("order_address").select("*").whereIn("id", orderAddressIds)
    : []

  const legacy = getPluginHook<GdprLegacyHook>(HOOK_NAMES.gdprLegacy)
  const legacyData = legacy
    ? await legacy.exportForSubject(subject)
    : { orders: [], lines: [] }

  const analytics = getPluginHook<GdprAnalyticsHook>(HOOK_NAMES.gdprAnalytics)
  const orderIds = orders.map((o) => o.id as string)
  const analyticsData = analytics
    ? await analytics.exportForSubject({ orderIds })
    : { linkedOrderEventCount: 0 }

  return {
    customer: customer ?? null,
    addresses,
    orders,
    orderAddresses,
    legacyOrders: legacyData.orders,
    legacyLineItems: legacyData.lines,
    analyticsEventCount: analyticsData.linkedOrderEventCount,
  }
}
