import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20260902122200 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "gdpr_request" ("id" text not null, "type" text check ("type" in ('export', 'erasure')) not null, "status" text check ("status" in ('previewed', 'completed', 'applied', 'failed')) not null, "subject_email" text not null, "subject_customer_id" text null, "requested_by" text null, "preview" jsonb null, "result" jsonb null, "completed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gdpr_request_pkey" primary key ("id"));`,
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_hp_gdpr_request_subject_email" ON "gdpr_request" ("subject_email") WHERE deleted_at IS NULL;`,
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_hp_gdpr_request_type_status" ON "gdpr_request" ("type", "status") WHERE deleted_at IS NULL;`,
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_hp_gdpr_request_created_at" ON "gdpr_request" ("created_at") WHERE deleted_at IS NULL;`,
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_hp_gdpr_request_deleted_at" ON "gdpr_request" ("deleted_at") WHERE deleted_at IS NULL;`,
    )
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "gdpr_request" cascade;`)
  }
}
