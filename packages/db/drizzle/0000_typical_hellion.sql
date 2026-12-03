CREATE TABLE "link_product_sales_channel" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"sales_channel_id" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "link_product_variant_price_set" (
	"id" text PRIMARY KEY NOT NULL,
	"product_variant_id" text NOT NULL,
	"price_set_id" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "zay_permission" (
	"key" text PRIMARY KEY NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"module" text DEFAULT 'core' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "zay_role_permission" (
	"role_id" text NOT NULL,
	"permission_key" text NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "zay_role_permission_role_id_permission_key_pk" PRIMARY KEY("role_id","permission_key")
);
--> statement-breakpoint
CREATE TABLE "zay_role" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "zay_role_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "zay_user_role" (
	"user_id" text NOT NULL,
	"role_id" text NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "zay_user_role_user_id_role_id_pk" PRIMARY KEY("user_id","role_id")
);
--> statement-breakpoint
CREATE TABLE "currency" (
	"code" text PRIMARY KEY NOT NULL,
	"symbol" text NOT NULL,
	"symbol_native" text NOT NULL,
	"name" text NOT NULL,
	"decimal_digits" integer DEFAULT 2 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "region_country" (
	"iso_2" text PRIMARY KEY NOT NULL,
	"iso_3" text NOT NULL,
	"name" text NOT NULL,
	"display_name" text NOT NULL,
	"region_id" text
);
--> statement-breakpoint
CREATE TABLE "region" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"currency_code" text NOT NULL,
	"tax_inclusive" boolean DEFAULT false NOT NULL,
	"automatic_taxes" boolean DEFAULT true NOT NULL,
	"payment_provider_ids" jsonb DEFAULT '["manual"]'::jsonb NOT NULL,
	"fulfillment_provider_ids" jsonb DEFAULT '["flat-rate"]'::jsonb NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sales_channel" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"is_disabled" boolean DEFAULT false NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "product_category" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"handle" text NOT NULL,
	"parent_category_id" text,
	"rank" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_internal" boolean DEFAULT false NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "product_category_handle_unique" UNIQUE("handle")
);
--> statement-breakpoint
CREATE TABLE "product_category_product" (
	"product_id" text NOT NULL,
	"product_category_id" text NOT NULL,
	CONSTRAINT "product_category_product_product_id_product_category_id_pk" PRIMARY KEY("product_id","product_category_id")
);
--> statement-breakpoint
CREATE TABLE "product_collection" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"handle" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "product_collection_handle_unique" UNIQUE("handle")
);
--> statement-breakpoint
CREATE TABLE "product_option" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"title" text NOT NULL,
	"values" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_variant" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"title" text NOT NULL,
	"sku" text,
	"barcode" text,
	"options" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"manage_inventory" boolean DEFAULT true NOT NULL,
	"allow_backorder" boolean DEFAULT false NOT NULL,
	"variant_rank" integer DEFAULT 0 NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "product" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"subtitle" text,
	"handle" text NOT NULL,
	"description" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"thumbnail" text,
	"collection_id" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "product_handle_unique" UNIQUE("handle")
);
--> statement-breakpoint
CREATE TABLE "price_list" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"type" text DEFAULT 'sale' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"rules" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "price_set" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "price" (
	"id" text PRIMARY KEY NOT NULL,
	"price_set_id" text NOT NULL,
	"price_list_id" text,
	"currency_code" text NOT NULL,
	"amount" integer NOT NULL,
	"min_quantity" integer,
	"max_quantity" integer,
	"rules" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "zay_role_permission" ADD CONSTRAINT "zay_role_permission_role_id_zay_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."zay_role"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zay_role_permission" ADD CONSTRAINT "zay_role_permission_permission_key_zay_permission_key_fk" FOREIGN KEY ("permission_key") REFERENCES "public"."zay_permission"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zay_user_role" ADD CONSTRAINT "zay_user_role_role_id_zay_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."zay_role"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "region_country" ADD CONSTRAINT "region_country_region_id_region_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."region"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "region" ADD CONSTRAINT "region_currency_code_currency_code_fk" FOREIGN KEY ("currency_code") REFERENCES "public"."currency"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_category_product" ADD CONSTRAINT "product_category_product_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_category_product" ADD CONSTRAINT "product_category_product_product_category_id_product_category_id_fk" FOREIGN KEY ("product_category_id") REFERENCES "public"."product_category"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_option" ADD CONSTRAINT "product_option_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_collection_id_product_collection_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."product_collection"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price" ADD CONSTRAINT "price_price_set_id_price_set_id_fk" FOREIGN KEY ("price_set_id") REFERENCES "public"."price_set"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price" ADD CONSTRAINT "price_price_list_id_price_list_id_fk" FOREIGN KEY ("price_list_id") REFERENCES "public"."price_list"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_link_product_sales_channel_pair" ON "link_product_sales_channel" USING btree ("product_id","sales_channel_id");--> statement-breakpoint
CREATE INDEX "idx_link_product_sales_channel_left" ON "link_product_sales_channel" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "idx_link_product_sales_channel_right" ON "link_product_sales_channel" USING btree ("sales_channel_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_link_product_variant_price_set_pair" ON "link_product_variant_price_set" USING btree ("product_variant_id","price_set_id");--> statement-breakpoint
CREATE INDEX "idx_link_product_variant_price_set_left" ON "link_product_variant_price_set" USING btree ("product_variant_id");--> statement-breakpoint
CREATE INDEX "idx_link_product_variant_price_set_right" ON "link_product_variant_price_set" USING btree ("price_set_id");--> statement-breakpoint
CREATE INDEX "idx_zay_role_permission_role" ON "zay_role_permission" USING btree ("role_id");--> statement-breakpoint
CREATE INDEX "idx_zay_user_role_user" ON "zay_user_role" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_region_country_region" ON "region_country" USING btree ("region_id");--> statement-breakpoint
CREATE INDEX "idx_product_category_parent" ON "product_category" USING btree ("parent_category_id");--> statement-breakpoint
CREATE INDEX "idx_product_option_product" ON "product_option" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "idx_product_variant_product" ON "product_variant" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "idx_product_variant_sku" ON "product_variant" USING btree ("sku");--> statement-breakpoint
CREATE INDEX "idx_product_status" ON "product" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_product_collection" ON "product" USING btree ("collection_id");--> statement-breakpoint
CREATE INDEX "idx_price_list_status" ON "price_list" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_price_price_set" ON "price" USING btree ("price_set_id");--> statement-breakpoint
CREATE INDEX "idx_price_price_list" ON "price" USING btree ("price_list_id");--> statement-breakpoint
CREATE INDEX "idx_price_currency" ON "price" USING btree ("currency_code");