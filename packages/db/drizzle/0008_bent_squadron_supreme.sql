CREATE TABLE "order_claim" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"type" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"claim_items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"additional_items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"refund_amount" integer DEFAULT 0 NOT NULL,
	"refund_id" text,
	"fulfillment_id" text,
	"note" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_exchange" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"return_id" text,
	"fulfillment_id" text,
	"return_items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"additional_items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"difference_amount" integer DEFAULT 0 NOT NULL,
	"payment_collection_id" text,
	"refund_id" text,
	"note" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflow_step_execution" (
	"id" text PRIMARY KEY NOT NULL,
	"execution_id" text NOT NULL,
	"step_name" text NOT NULL,
	"step_index" integer NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"input_snapshot" jsonb,
	"output_snapshot" jsonb,
	"compensate_input" jsonb,
	"attempt" integer DEFAULT 1 NOT NULL,
	"error_message" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "workflow_execution" ADD COLUMN "active_step" text;--> statement-breakpoint
ALTER TABLE "workflow_execution" ADD COLUMN "last_heartbeat_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "order_claim" ADD CONSTRAINT "order_claim_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_exchange" ADD CONSTRAINT "order_exchange_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_step_execution" ADD CONSTRAINT "workflow_step_execution_execution_id_workflow_execution_id_fk" FOREIGN KEY ("execution_id") REFERENCES "public"."workflow_execution"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_order_claim_order" ON "order_claim" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_order_exchange_order" ON "order_exchange" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_wf_step_exec_run" ON "workflow_step_execution" USING btree ("execution_id","step_index");--> statement-breakpoint
CREATE INDEX "idx_wf_step_exec_status" ON "workflow_step_execution" USING btree ("status");