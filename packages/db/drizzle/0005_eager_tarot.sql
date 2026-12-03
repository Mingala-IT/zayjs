CREATE TABLE "link_stock_location_fulfillment_set" (
	"id" text PRIMARY KEY NOT NULL,
	"stock_location_id" text NOT NULL,
	"fulfillment_set_id" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "fulfillment_set" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" text DEFAULT 'shipping' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_zone" (
	"id" text PRIMARY KEY NOT NULL,
	"fulfillment_set_id" text NOT NULL,
	"name" text NOT NULL,
	"geo_zones" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shipping_option" (
	"id" text PRIMARY KEY NOT NULL,
	"service_zone_id" text NOT NULL,
	"shipping_profile_id" text,
	"provider_id" text DEFAULT 'flat-rate' NOT NULL,
	"name" text NOT NULL,
	"price_type" text DEFAULT 'flat' NOT NULL,
	"amount" integer DEFAULT 0 NOT NULL,
	"currency_code" text DEFAULT 'usd' NOT NULL,
	"min_subtotal" integer,
	"max_subtotal" integer,
	"is_return" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shipping_profile" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" text DEFAULT 'custom' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tax_rate_rule" (
	"id" text PRIMARY KEY NOT NULL,
	"tax_rate_id" text NOT NULL,
	"reference" text NOT NULL,
	"reference_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tax_rate" (
	"id" text PRIMARY KEY NOT NULL,
	"tax_region_id" text NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"rate" double precision NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_combinable" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tax_region" (
	"id" text PRIMARY KEY NOT NULL,
	"country_code" text NOT NULL,
	"province_code" text,
	"default_rate" double precision DEFAULT 0 NOT NULL,
	"is_tax_inclusive" boolean DEFAULT false NOT NULL,
	"provider_id" text DEFAULT 'system' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_invite" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"role_id" text NOT NULL,
	"token" text NOT NULL,
	"invited_by" text,
	"accepted_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_invite_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "service_zone" ADD CONSTRAINT "service_zone_fulfillment_set_id_fulfillment_set_id_fk" FOREIGN KEY ("fulfillment_set_id") REFERENCES "public"."fulfillment_set"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipping_option" ADD CONSTRAINT "shipping_option_service_zone_id_service_zone_id_fk" FOREIGN KEY ("service_zone_id") REFERENCES "public"."service_zone"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipping_option" ADD CONSTRAINT "shipping_option_shipping_profile_id_shipping_profile_id_fk" FOREIGN KEY ("shipping_profile_id") REFERENCES "public"."shipping_profile"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_rate_rule" ADD CONSTRAINT "tax_rate_rule_tax_rate_id_tax_rate_id_fk" FOREIGN KEY ("tax_rate_id") REFERENCES "public"."tax_rate"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_rate" ADD CONSTRAINT "tax_rate_tax_region_id_tax_region_id_fk" FOREIGN KEY ("tax_region_id") REFERENCES "public"."tax_region"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_link_stock_location_fulfillment_set_pair" ON "link_stock_location_fulfillment_set" USING btree ("stock_location_id","fulfillment_set_id");--> statement-breakpoint
CREATE INDEX "idx_link_stock_location_fulfillment_set_left" ON "link_stock_location_fulfillment_set" USING btree ("stock_location_id");--> statement-breakpoint
CREATE INDEX "idx_link_stock_location_fulfillment_set_right" ON "link_stock_location_fulfillment_set" USING btree ("fulfillment_set_id");--> statement-breakpoint
CREATE INDEX "idx_service_zone_fset" ON "service_zone" USING btree ("fulfillment_set_id");--> statement-breakpoint
CREATE INDEX "idx_shipping_option_zone" ON "shipping_option" USING btree ("service_zone_id");--> statement-breakpoint
CREATE INDEX "idx_shipping_option_currency" ON "shipping_option" USING btree ("currency_code");--> statement-breakpoint
CREATE INDEX "idx_tax_rate_rule_rate" ON "tax_rate_rule" USING btree ("tax_rate_id");--> statement-breakpoint
CREATE INDEX "idx_tax_rate_region" ON "tax_rate" USING btree ("tax_region_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_tax_region_country_province" ON "tax_region" USING btree ("country_code","province_code");--> statement-breakpoint
CREATE INDEX "idx_tax_region_country" ON "tax_region" USING btree ("country_code");--> statement-breakpoint
CREATE INDEX "idx_staff_invite_email" ON "staff_invite" USING btree ("email");--> statement-breakpoint
CREATE INDEX "idx_staff_invite_token" ON "staff_invite" USING btree ("token");