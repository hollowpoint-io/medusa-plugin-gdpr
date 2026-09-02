import {
  authenticate,
  defineMiddlewares,
  validateAndTransformBody,
} from "@medusajs/framework/http"
import {
  PostGdprApplySchema,
  PostGdprRequestSchema,
} from "./admin/gdpr/validators"

const adminAuth = authenticate("user", ["session", "bearer"])

export default defineMiddlewares({
  routes: [
    {
      matcher: "/admin/gdpr",
      method: "GET",
      middlewares: [adminAuth],
    },
    {
      matcher: "/admin/gdpr",
      method: "POST",
      middlewares: [adminAuth, validateAndTransformBody(PostGdprRequestSchema)],
    },
    {
      matcher: "/admin/gdpr/:id",
      method: "GET",
      middlewares: [adminAuth],
    },
    {
      matcher: "/admin/gdpr/:id/apply",
      method: "POST",
      middlewares: [adminAuth, validateAndTransformBody(PostGdprApplySchema)],
    },
  ],
})
