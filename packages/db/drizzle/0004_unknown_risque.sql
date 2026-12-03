CREATE TABLE "link_api_key_sales_channel" (
	"id" text PRIMARY KEY NOT NULL,
	"api_key_id" text NOT NULL,
	"sales_channel_id" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "order_event" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"type" text NOT NULL,
	"actor" text,
	"message" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_outbox" (
	"id" text PRIMARY KEY NOT NULL,
	"event_name" text NOT NULL,
	"payload" jsonb,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"next_retry_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "idempotency_key" (
	"key" text PRIMARY KEY NOT NULL,
	"method" text NOT NULL,
	"path" text NOT NULL,
	"request_hash" text NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"response_status" integer,
	"response_body" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webhook_endpoint" (
	"id" text PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"events" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"secret" text NOT NULL,
	"redacted_secret" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflow_execution" (
	"id" text PRIMARY KEY NOT NULL,
	"workflow_name" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"executed_steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"compensations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error_message" text,
	"duration_ms" integer,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_link_api_key_sales_channel_pair" ON "link_api_key_sales_channel" USING btree ("api_key_id","sales_channel_id");--> statement-breakpoint
CREATE INDEX "idx_link_api_key_sales_channel_left" ON "link_api_key_sales_channel" USING btree ("api_key_id");--> statement-breakpoint
CREATE INDEX "idx_link_api_key_sales_channel_right" ON "link_api_key_sales_channel" USING btree ("sales_channel_id");--> statement-breakpoint
CREATE INDEX "idx_order_event_order" ON "order_event" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_event_outbox_status_retry" ON "event_outbox" USING btree ("status","next_retry_at");--> statement-breakpoint
CREATE INDEX "idx_idempotency_expires" ON "idempotency_key" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "idx_webhook_active" ON "webhook_endpoint" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_workflow_exec_name" ON "workflow_execution" USING btree ("workflow_name");--> statement-breakpoint
CREATE INDEX "idx_workflow_exec_status" ON "workflow_execution" USING btree ("status");