# Changelog

## 0.2.0

- First public release under `@hollowpoint/medusa-plugin-gdpr`.
- **Art. 17 hardening:** include completed `cart` and `cart_address` rows in erasure (closing the `completed_at IS NULL` gap) and add `auth_identity` (`provider_identity.entity_id` + `user_metadata`) pseudonymisation when present.
- Exclude test files from published tarballs, trim test/CLI peers, add `medusa-plugin-integration` keyword, and add GitHub Actions OIDC release workflow.
