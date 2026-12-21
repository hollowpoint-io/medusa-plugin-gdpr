import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ShieldCheck } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  Table,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { sdk } from "../../lib/sdk"

type ErasureAction = "pseudonymise" | "delete" | "retain"

type ErasureSurfaceRow = {
  surface: string
  matched: number
  action: ErasureAction
  fields: string[]
}

type GdprSubject = { email: string; customerId?: string | null }

type ErasurePreview = {
  subject: GdprSubject
  surfaces: ErasureSurfaceRow[]
  retained: string[]
}

type ErasureResult = ErasurePreview & {
  appliedAt: string
  changed: Array<{ surface: string; updated: number }>
  errors: Array<{ surface: string; message: string }>
}

type ExportBundle = {
  subject: GdprSubject
  orders: Record<string, unknown>[]
  legacyOrders: Record<string, unknown>[]
  analytics: { linkedOrderEventCount: number; note: string }
  generatedAt: string
}

type GdprRequestType = "export" | "erasure"
type GdprRequestStatus = "previewed" | "completed" | "applied" | "failed"

type GdprRequest = {
  id: string
  type: GdprRequestType
  status: GdprRequestStatus
  subject_email: string
  subject_customer_id: string | null
  preview: ErasurePreview | null
  result: ErasureResult | ExportBundle | null
  created_at: string
}

type RequestsResponse = { requests: GdprRequest[]; count: number }

function StatusBadge({ status }: { status: GdprRequestStatus }) {
  const color =
    status === "applied" || status === "completed"
      ? "green"
      : status === "previewed"
        ? "orange"
        : "red"
  return (
    <Badge size="2xsmall" color={color}>
      {status}
    </Badge>
  )
}

const GdprPage = () => {
  const queryClient = useQueryClient()
  const [email, setEmail] = useState("")
  const [activeRequest, setActiveRequest] = useState<GdprRequest | null>(null)
  const [applyOpen, setApplyOpen] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState("")
  const [offset, setOffset] = useState(0)

  const { data, isLoading, isError, error, refetch } = useQuery<RequestsResponse>({
    queryKey: ["gdpr-requests", offset],
    queryFn: () => sdk.client.fetch("/admin/gdpr", { query: { limit: 50, offset } }),
  })
  const requests = data?.requests ?? []

  const createRequest = useMutation({
    mutationFn: ({
      type,
      email: subjectEmail,
    }: {
      type: GdprRequestType
      email: string
    }) =>
      sdk.client.fetch<{ request: GdprRequest }>("/admin/gdpr", {
        method: "POST",
        body: { type, email: subjectEmail },
      }),
    onSuccess: (payload) => {
      setActiveRequest(payload.request)
      queryClient.invalidateQueries({ queryKey: ["gdpr-requests"] })
      toast.success(
        payload.request.type === "export"
          ? "Export ready."
          : "Preview ready — type the email to apply.",
      )
    },
    onError: (error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Request failed")
    },
  })

  const applyErasure = useMutation({
    mutationFn: ({ id, confirmEmail: typed }: { id: string; confirmEmail: string }) =>
      sdk.client.fetch<{ request: GdprRequest; result: ErasureResult }>(
        `/admin/gdpr/${id}/apply`,
        { method: "POST", body: { confirmEmail: typed } },
      ),
    onSuccess: (payload) => {
      setActiveRequest(payload.request)
      setApplyOpen(false)
      setConfirmEmail("")
      queryClient.invalidateQueries({ queryKey: ["gdpr-requests"] })
      toast.success("Erasure applied.")
    },
    onError: (error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Apply failed")
    },
  })

  const confirmMatches =
    !!activeRequest &&
    confirmEmail.trim().toLowerCase() ===
      activeRequest.subject_email.trim().toLowerCase()

  const activePreview: ErasurePreview | null =
    activeRequest?.type === "erasure"
      ? ((activeRequest.status === "applied"
          ? (activeRequest.result as ErasureResult | null)
          : activeRequest.preview) as ErasurePreview | null)
      : null

  return (
    <Container className="p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Customer data requests</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Use this only when a customer requests a copy of their personal data or eligible deletion.
          Verify their identity and review what can be retained before acting. Erasure
          pseudonymises identifiers and retains financial records. Apply
          requires typing the subject email exactly.
        </Text>
        <Button asChild size="small" variant="secondary"><Link to="/customers">Back to Customers</Link></Button>
      </div>

      <div className="flex flex-col gap-3 border-t px-6 py-4 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-y-2">
          <Label size="small">Subject email</Label>
          <Input
            type="email"
            placeholder="person@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button
            size="small"
            variant="secondary"
            disabled={!email.trim() || createRequest.isPending}
            onClick={() =>
              createRequest.mutate({ type: "export", email: email.trim() })
            }
          >
            Export data
          </Button>
          <Button
            size="small"
            disabled={!email.trim() || createRequest.isPending}
            onClick={() =>
              createRequest.mutate({ type: "erasure", email: email.trim() })
            }
          >
            Preview erasure
          </Button>
        </div>
      </div>

      {activeRequest?.type === "export" && activeRequest.status === "completed" && activeRequest.result && (
        <div className="flex flex-col gap-3 border-t px-6 py-4">
          <Text size="small" weight="plus">Export ready for {activeRequest.subject_email}</Text>
          <Text size="small" className="text-ui-fg-subtle">Download the existing request's JSON bundle. It contains personal data: share securely with the verified requester. Other external services may require a separate review.</Text>
          <Button size="small" variant="secondary" onClick={() => {
            const downloadUrl = URL.createObjectURL(new Blob([JSON.stringify(activeRequest.result, null, 2)], { type: "application/json" }))
            const anchor = document.createElement("a")
            anchor.href = downloadUrl
            anchor.download = `customer-data-${activeRequest.id}.json`
            document.body.appendChild(anchor)
            anchor.click()
            anchor.remove()
            setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
          }}>Download data bundle</Button>
        </div>
      )}

      {activePreview && (
        <div className="border-t px-6 py-4">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Surface</Table.HeaderCell>
                <Table.HeaderCell>Action</Table.HeaderCell>
                <Table.HeaderCell>Matched</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {activePreview.surfaces.map((surface) => (
                <Table.Row key={surface.surface}>
                  <Table.Cell className="font-mono text-xs">
                    {surface.surface}
                  </Table.Cell>
                  <Table.Cell>{surface.action}</Table.Cell>
                  <Table.Cell>{surface.matched}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          {activeRequest?.status === "previewed" && (
            <div className="mt-4">
              <Button size="small" onClick={() => setApplyOpen(true)}>
                Apply erasure
              </Button>
            </div>
          )}
        </div>
      )}

      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Email</Table.HeaderCell>
            <Table.HeaderCell>Type</Table.HeaderCell>
            <Table.HeaderCell>Status</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {requests.map((request) => (
            <Table.Row
              key={request.id}
              className="cursor-pointer"
              onClick={() => { setActiveRequest(request); setApplyOpen(false); setConfirmEmail("") }}
            >
              <Table.Cell>{request.subject_email}</Table.Cell>
              <Table.Cell>{request.type}</Table.Cell>
              <Table.Cell>
                <StatusBadge status={request.status} />
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      {isLoading && <Text size="small" className="px-6 py-4">Loading customer requests…</Text>}
      {isError && <div className="px-6 py-4"><Text size="small" className="text-ui-fg-error">{error instanceof Error ? error.message : "Could not load customer requests."}</Text><Button size="small" variant="secondary" onClick={() => void refetch()}>Retry</Button></div>}
      {!isLoading && !isError && !requests.length && (
        <Text size="small" className="px-6 py-4 text-ui-fg-subtle">
          No requests yet.
        </Text>
      )}
      <div className="flex items-center gap-3 px-6 py-4">
        <Text size="small">{data?.count ?? 0} requests</Text>
        <Button size="small" variant="secondary" disabled={!offset || isLoading} onClick={() => setOffset(Math.max(0, offset - 50))}>Previous</Button>
        <Button size="small" variant="secondary" disabled={isLoading || offset + 50 >= (data?.count ?? 0)} onClick={() => setOffset(offset + 50)}>Next</Button>
      </div>

      <Drawer open={applyOpen} onOpenChange={setApplyOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Type the subject email to apply</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-3">
            <Label>Subject email</Label>
            <Input
              value={confirmEmail}
              onChange={(event) => setConfirmEmail(event.target.value)}
            />
            <Button
              disabled={!confirmMatches || applyErasure.isPending}
              isLoading={applyErasure.isPending}
              onClick={() =>
                activeRequest &&
                applyErasure.mutate({
                  id: activeRequest.id,
                  confirmEmail,
                })
              }
            >
              Apply irreversible erasure
            </Button>
          </Drawer.Body>
        </Drawer.Content>
      </Drawer>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Customer data requests",
  icon: ShieldCheck,
})

export default GdprPage
