CREATE TABLE "gifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"earned" integer NOT NULL,
	"expires" timestamp with time zone NOT NULL,
	"used" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gifts_restaurant_id_customer_id_earned_unique" UNIQUE("restaurant_id","customer_id","earned")
);
--> statement-breakpoint
ALTER TABLE "gifts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"rule" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "offers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "dob" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "first_device" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "code_hash" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "code_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "linked_device" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "linked_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "menu_items" ADD COLUMN "local_name" text;--> statement-breakpoint
ALTER TABLE "menu_items" ADD COLUMN "local_description" text;--> statement-breakpoint
ALTER TABLE "menu_items" ADD COLUMN "local_photo" integer;--> statement-breakpoint
ALTER TABLE "menu_items" ADD COLUMN "track" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "menu_items" ADD COLUMN "recipe" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "gift_id" uuid;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "discount" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "promotion" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "visit_minimum" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "deals" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "additions" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "usage" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "product_photos" ADD COLUMN "local_webp" text;--> statement-breakpoint
ALTER TABLE "product_photos" ADD COLUMN "restaurant_id" uuid;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "visit_minimum" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "redeem_minimum" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "gift_days" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "gifts" ADD CONSTRAINT "gifts_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gifts" ADD CONSTRAINT "gifts_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "offers_shop" ON "offers" USING btree ("restaurant_id");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_gift_id_gifts_id_fk" FOREIGN KEY ("gift_id") REFERENCES "public"."gifts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_photos" ADD CONSTRAINT "product_photos_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
DO $$
DECLARE app_role text;
BEGIN
  FOR app_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.gifts, public.offers FROM %I', app_role);
  END LOOP;
END $$;
--> statement-breakpoint
UPDATE customers c SET first_device = (
 SELECT guest_device FROM orders o WHERE o.customer_id=c.id AND o.restaurant_id=c.restaurant_id
 ORDER BY o.number LIMIT 1
);
--> statement-breakpoint
-- Preserve the next surprise for existing customers with a completed qualifying cycle.
INSERT INTO gifts (restaurant_id,customer_id,earned,expires)
 SELECT o.restaurant_id,o.customer_id,MAX(o.visit),now() + r.gift_days * interval '1 day'
 FROM orders o JOIN restaurants r ON r.id=o.restaurant_id
 WHERE o.customer_id IS NOT NULL AND r.reward_on
 GROUP BY o.restaurant_id,o.customer_id,r.reward_every,r.gift_days
 HAVING (MAX(o.visit)+1)%r.reward_every=0
 AND NOT bool_or(o.reward IS NOT NULL AND o.stage NOT IN ('Completed','Cancelled'));
