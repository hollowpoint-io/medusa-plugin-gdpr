# @hollowpoint-io/medusa-plugin-gdpr

Subject-access export and identifier erasure for Medusa v2. Erasure
pseudonymises personal fields and retains financial records.

Authored by Billy Mahmood. Maintained by Hollowpoint. MIT licensed.

## Distribution

Private Hollowpoint source. Manifest has `private: true` and a failing
`prepublishOnly` guard.

    npm ci
    npm run leak-scan
    npm run lint
    npm test
    npm run build
    npm pack --ignore-scripts

Register:

    plugins: [
      "@hollowpoint-io/medusa-plugin-gdpr",
    ]

Then `npx medusa db:migrate`.

## What you get

- POST `/admin/gdpr` with `{ type: "export" | "erasure", email }`
- GET `/admin/gdpr` and GET `/admin/gdpr/:id`
- POST `/admin/gdpr/:id/apply` with `{ confirmEmail }` — typed email match required
- Admin GDPR page
- Optional hooks for legacy orders and analytics events
