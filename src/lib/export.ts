import { normalizeEmail } from "./pseudonymise"
import type { GdprSubject } from "./erasure-plan"

type Row = Record<string, unknown>

export type RawSubjectRows = {
  customer: Row | null
  addresses: Row[]
  orders: Row[]
  orderAddresses: Row[]
  legacyOrders: Row[]
  legacyLineItems: Row[]
  analyticsEventCount: number
}

export type ExportBundle = {
  subject: GdprSubject
  customer: Row | null
  addresses: Row[]
  orders: Row[]
  orderAddresses: Row[]
  legacyOrders: Row[]
  legacyLineItems: Row[]
  analytics: { linkedOrderEventCount: number; note: string }
  generatedAt: string
}

const ANALYTICS_NOTE =
  "Analytics events are linked only via native order_id when an analytics hook is registered. Anonymous browsing activity is not included."

const rowEmailMatches = (
  row: Row,
  emailKey: string,
  subjectEmail: string | null,
): boolean => {
  const rowEmail = normalizeEmail(row?.[emailKey])
  return rowEmail !== null && rowEmail === subjectEmail
}

const rowCustomerIdMatches = (
  row: Row,
  customerIdKey: string,
  customerId: string | null,
): boolean => customerId !== null && row?.[customerIdKey] === customerId

export function buildExportBundle(
  subject: GdprSubject,
  raw: RawSubjectRows,
  generatedAt: string,
): ExportBundle {
  const subjectEmail = normalizeEmail(subject.email)
  const customerId = subject.customerId ?? null

  const customer =
    raw.customer &&
    (rowCustomerIdMatches(raw.customer, "id", customerId) ||
      rowEmailMatches(raw.customer, "email", subjectEmail))
      ? raw.customer
      : null

  const addresses = raw.addresses.filter((a) =>
    rowCustomerIdMatches(a, "customer_id", customerId),
  )

  const orders = raw.orders.filter(
    (o) =>
      rowCustomerIdMatches(o, "customer_id", customerId) ||
      rowEmailMatches(o, "email", subjectEmail),
  )

  const orderAddressIds = new Set<unknown>()
  for (const order of orders) {
    if (order.shipping_address_id) {
      orderAddressIds.add(order.shipping_address_id)
    }
    if (order.billing_address_id) {
      orderAddressIds.add(order.billing_address_id)
    }
  }
  const orderAddresses = raw.orderAddresses.filter((a) =>
    orderAddressIds.has(a.id),
  )

  const legacyOrders = raw.legacyOrders.filter(
    (o) =>
      rowCustomerIdMatches(o, "medusa_customer_id", customerId) ||
      rowEmailMatches(o, "customer_email", subjectEmail),
  )
  const legacyOrderIds = new Set(legacyOrders.map((o) => o.id))
  const legacyLineItems = raw.legacyLineItems.filter((li) =>
    legacyOrderIds.has(li.legacy_order_id),
  )

  return {
    subject,
    customer,
    addresses,
    orders,
    orderAddresses,
    legacyOrders,
    legacyLineItems,
    analytics: {
      linkedOrderEventCount: raw.analyticsEventCount,
      note: ANALYTICS_NOTE,
    },
    generatedAt,
  }
}
