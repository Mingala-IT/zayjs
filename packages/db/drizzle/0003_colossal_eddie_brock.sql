CREATE TABLE "api_key" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"type" text DEFAULT 'publishable' NOT NULL,
	"token" text NOT NULL,
	"redacted" text NOT NULL,
	"created_by" text,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "api_key_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "store" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text DEFAULT 'Zay Commerce' NOT NULL,
	"default_currency_code" text DEFAULT 'usd' NOT NULL,
	"supported_currency_codes" jsonb DEFAULT '["usd","mmk"]'::jsonb NOT NULL,
	"default_region_id" text,
	"default_sales_channel_id" text,
	"default_location_id" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_api_key_token" ON "api_key" USING btree ("token");