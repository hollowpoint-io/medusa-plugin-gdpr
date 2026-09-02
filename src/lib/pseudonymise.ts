import { MedusaError } from "@medusajs/framework/utils"

export const REDACTED_NAME = "[erased]"
const REDACTED_DOMAIN = ["erased", "invalid"].join(".")
const REDACTED_EMAIL_PATTERN = new RegExp(
  `^erased-[^@\\s]+@${REDACTED_DOMAIN.replace(".", "\\.")}$`,
  "i",
)

export function redactedEmail(gdprRequestId: string): string {
  const id = typeof gdprRequestId === "string" ? gdprRequestId.trim() : ""
  if (!id) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "redactedEmail requires a non-empty gdprRequestId",
    )
  }
  return `erased-${id}@${REDACTED_DOMAIN}`
}

export function isRedactedEmail(email: unknown): boolean {
  return typeof email === "string" && REDACTED_EMAIL_PATTERN.test(email.trim())
}

export function normalizeEmail(email: unknown): string | null {
  if (typeof email !== "string") {
    return null
  }
  const trimmed = email.trim().toLowerCase()
  return trimmed.length ? trimmed : null
}

export function emailsMatch(a: unknown, b: unknown): boolean {
  const na = normalizeEmail(a)
  const nb = normalizeEmail(b)
  return na !== null && na === nb
}

export type RedactedPersonFields = {
  first_name: string
  last_name: string
  phone: null
}

export function redactedPersonFields(): RedactedPersonFields {
  return {
    first_name: REDACTED_NAME,
    last_name: REDACTED_NAME,
    phone: null,
  }
}

export type RedactedAddressFields = {
  first_name: string
  last_name: string
  company: string
  address_1: string
  address_2: null
  city: string
  province: string
  postal_code: string
  phone: null
}

export function redactedAddressFields(): RedactedAddressFields {
  return {
    first_name: REDACTED_NAME,
    last_name: REDACTED_NAME,
    company: REDACTED_NAME,
    address_1: REDACTED_NAME,
    address_2: null,
    city: REDACTED_NAME,
    province: REDACTED_NAME,
    postal_code: REDACTED_NAME,
    phone: null,
  }
}

export function isAddressAlreadyRedacted(row: {
  first_name?: unknown
}): boolean {
  return row?.first_name === REDACTED_NAME
}

const PII_METADATA_EXACT_KEYS = new Set<string>(["date_of_birth"])
const PII_METADATA_PREFIXES = ["shopify_", "av_", "risk_"]

export function isPiiMetadataKey(key: string): boolean {
  if (PII_METADATA_EXACT_KEYS.has(key)) {
    return true
  }
  return PII_METADATA_PREFIXES.some((prefix) => key.startsWith(prefix))
}

function isPlainMetadataObject(
  metadata: unknown,
): metadata is Record<string, unknown> {
  return !!metadata && typeof metadata === "object" && !Array.isArray(metadata)
}

export function metadataHasPii(metadata: unknown): boolean {
  if (!isPlainMetadataObject(metadata)) {
    return false
  }
  return Object.keys(metadata).some(isPiiMetadataKey)
}

export function scrubMetadataPii(
  metadata: unknown,
): Record<string, unknown> | null {
  if (!isPlainMetadataObject(metadata)) {
    return null
  }
  const scrubbed: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(metadata)) {
    if (!isPiiMetadataKey(key)) {
      scrubbed[key] = value
    }
  }
  return scrubbed
}

export function wouldChangeCount(
  totalMatched: number,
  alreadyRedacted: number,
): number {
  const delta = totalMatched - alreadyRedacted
  return delta > 0 ? delta : 0
}

export function applyErasureToCustomerRow(
  row: { id: string; email: string; first_name?: string | null; last_name?: string | null },
  gdprRequestId: string,
) {
  if (isRedactedEmail(row.email)) {
    return { changed: false, row }
  }
  return {
    changed: true,
    row: {
      ...row,
      email: redactedEmail(gdprRequestId),
      ...redactedPersonFields(),
    },
  }
}
