# @hollowpoint/medusa-plugin-gdpr

UK/EU GDPR **Art. 15 Subject Access Request (SAR) export** and **Art. 17 Right to Erasure** (pseudonymise PII while retaining financial & statutory order totals) for [Medusa](https://medusajs.com) v2.

Authored by Billy Mahmood. Maintained by [Hollowpoint](https://hollowpoint.io). MIT licensed.

## Install

```bash
npm install @hollowpoint/medusa-plugin-gdpr
```

```ts
// medusa-config.ts
module.exports = defineConfig({
  plugins: [
    "@hollowpoint/medusa-plugin-gdpr",
  ],
})
```

Then run migrations:

```bash
npx medusa db:migrate
```

Built and tested against Medusa `>=2.17 <3`.

### Medusa Admin Vite Dedupe (npm 10+)

If your Medusa host uses npm 10+ and Admin plugin pages throw `No QueryClient set`, add `resolve.dedupe` under `admin.vite` in `medusa-config.ts` so Vite shares `@medusajs/dashboard`'s single React Query context:

```ts
admin: {
  vite: () => ({
    resolve: {
      dedupe: [
        "react",
        "react-dom",
        "react-router",
        "react-router-dom",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
  }),
},
```

## What you get

- **Two-phase preview & apply** — create a GDPR request (`export` or `erasure`), inspect matched row counts across every surface, then apply only with explicit typed email confirmation (`confirmEmail`)
- **Audit trail** — every request, preview, and apply result is persisted in `gdpr_request`
- **Comprehensive PII coverage** — pseudonymises `customer`, `customer_address`, `order`, `order_address`, open & completed `cart` + `cart_address`, and `provider_identity` (`entity_id` + `user_metadata`), while retaining order totals, dates, line items, and `country_code` for statutory tax/accounting obligations
- **Pluggable hooks** — optional extension hooks for legacy order archives and analytics event stores
- **Native Admin page (`GDPR`)** — run SAR exports and preview/apply erasures directly in Medusa Admin

## API

| Method | Path | Notes |
|---|---|---|
| `GET` | `/admin/gdpr` | List GDPR requests |
| `POST` | `/admin/gdpr` | Create preview request (`{ type: "export" \| "erasure", email }`) |
| `GET` | `/admin/gdpr/:id` | Retrieve request preview / result |
| `POST` | `/admin/gdpr/:id/apply` | Execute erasure (`{ confirmEmail }` required) |

## Develop

```bash
npm install
npm run leak-scan
npm run lint
npm test
npm run build
```

Need UK/EU compliance & Medusa v2 engineering? [Hollowpoint](https://hollowpoint.io) builds Medusa storefronts and migrations.
