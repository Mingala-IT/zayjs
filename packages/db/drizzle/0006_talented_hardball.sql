CREATE TABLE "product_image" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"url" text NOT NULL,
	"alt" text,
	"rank" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_tag_product" (
	"product_id" text NOT NULL,
	"product_tag_id" text NOT NULL,
	CONSTRAINT "product_tag_product_product_id_product_tag_id_pk" PRIMARY KEY("product_id","product_tag_id")
);
--> statement-breakpoint
CREATE TABLE "product_tag" (
	"id" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_tag_value_unique" UNIQUE("value")
);
--> statement-breakpoint
CREATE TABLE "product_type" (
	"id" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_type_value_unique" UNIQUE("value")
);
--> statement-breakpoint
CREATE TABLE "campaign" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"campaign_identifier" text NOT NULL,
	"description" text,
	"budget_type" text DEFAULT 'usage' NOT NULL,
	"budget_limit" integer,
	"budget_used" integer DEFAULT 0 NOT NULL,
	"currency_code" text,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_campaign_identifier_unique" UNIQUE("campaign_identifier")
);
--> statement-breakpoint
CREATE TABLE "promotion_rule" (
	"id" text PRIMARY KEY NOT NULL,
	"promotion_id" text NOT NULL,
	"attribute" text NOT NULL,
	"operator" text DEFAULT 'in' NOT NULL,
	"values" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "draft_order" (
	"id" text PRIMARY KEY NOT NULL,
	"display_id" serial NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"region_id" text NOT NULL,
	"sales_channel_id" text,
	"customer_id" text,
	"email" text,
	"currency_code" text NOT NULL,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"shipping_address" jsonb,
	"shipping_total" integer DEFAULT 0 NOT NULL,
	"subtotal" integer DEFAULT 0 NOT NULL,
	"tax_total" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"order_id" text,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_change" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"actions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"difference_amount" integer DEFAULT 0 NOT NULL,
	"created_by" text,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refund_reason" (
	"id" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "return_reason" (
	"id" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"label" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "return_reason_value_unique" UNIQUE("value")
);
--> statement-breakpoint
ALTER TABLE "product" ADD COLUMN "type_id" text;--> statement-breakpoint
ALTER TABLE "promotion" ADD COLUMN "campaign_id" text;--> statement-breakpoint
ALTER TABLE "promotion" ADD COLUMN "buy_quantity" integer;--> statement-breakpoint
ALTER TABLE "promotion" ADD COLUMN "get_quantity" integer;--> statement-breakpoint
ALTER TABLE "order_return" ADD COLUMN "received_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "order_return" ADD COLUMN "restocked_location_id" text;--> statement-breakpoint
ALTER TABLE "order_return" ADD COLUMN "received_items" jsonb;--> statement-breakpoint
ALTER TABLE "product_image" ADD CONSTRAINT "product_image_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_tag_product" ADD CONSTRAINT "product_tag_product_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_tag_product" ADD CONSTRAINT "product_tag_product_product_tag_id_product_tag_id_fk" FOREIGN KEY ("product_tag_id") REFERENCES "public"."product_tag"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion_rule" ADD CONSTRAINT "promotion_rule_promotion_id_promotion_id_fk" FOREIGN KEY ("promotion_id") REFERENCES "public"."promotion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_change" ADD CONSTRAINT "order_change_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_product_image_product" ON "product_image" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "idx_campaign_identifier" ON "campaign" USING btree ("campaign_identifier");--> statement-breakpoint
CREATE INDEX "idx_promotion_rule_promo" ON "promotion_rule" USING btree ("promotion_id");--> statement-breakpoint
CREATE INDEX "idx_draft_order_status" ON "draft_order" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_order_change_order" ON "order_change" USING btree ("order_id");--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_type_id_product_type_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."product_type"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotion" ADD CONSTRAINT "promotion_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_promotion_campaign" ON "promotion" USING btree ("campaign_id");