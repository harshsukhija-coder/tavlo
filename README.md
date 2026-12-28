# Tavlo Pulse

[Action guide for guests and staff](apps/web/GUIDE.md) · [Search the local guide](http://localhost:3000/guide)

The menu, offer, recipe, customer, ticket and gift changes ship in `0003_pulse.sql`. Migrate the target database before deploying. Existing tickets keep their original lines. Recipe tracking starts disabled. The migration preserves a pending surprise for customers one qualifying visit short of their next interval.

Tavlo is a multi-restaurant ordering and operations app built with Next.js, React, shadcn/ui, Hono, Drizzle and PostgreSQL. It uses integer paise for money and Indian Standard Time for reporting.

[Product specification](SPEC.md) · [Desktop preview](docs/previews/landing.png) · [Mobile preview](docs/previews/mobile-landing.png) · [Photography and prompts](docs/menu-photography.md)

[Logo files](docs/brand/README.md) · [Sign-in preview](docs/previews/signin.png) · [Training workspace](docs/previews/training.png)

While a menu, workspace or restaurant list loads, a skeleton shows the layout with a [short contextual tip](docs/previews/loading.png). Tips change every 4.2 seconds while the tab is visible. Reduced motion keeps the screen still. Loading ends as soon as the data arrives.

## Inside the workspace

The overview shows sales, open tickets, table use and the most popular dishes. Before the first payment it shows available menu items at their listed prices. **Sales report** opens the period chart and payment breakdown.

Use **⌘ K** or **Ctrl K** to search pages and tasks. On a phone, the bottom bar shows frequent actions for your role. **More** opens the restaurant switcher and full page list. The sun and moon buttons change a shared appearance preference for the landing page, staff, guest and training screens on this browser. Dark is the default.

[Overview](docs/previews/overview.png) · [Light landing page](docs/previews/landing-pearl.png) · [Themed dropdowns](docs/previews/dropdown.png) · [Catalogue](docs/previews/catalogue.png) · [Role comparison](docs/previews/role-guide.png) · [Light theme](docs/previews/overview-light.png) · [Phone overview](docs/previews/overview-phone.png) · [Phone navigation](docs/previews/navigation.png) · [Order counter](docs/previews/counter.png) · [Table navigation](docs/previews/table-floor.png) · [Combo manager](docs/previews/combo-manager.png)

### Curate a menu

Owners and managers can open **Global products**, search by name or size, filter by category or diet and sort by price. The supplied library has 703 entries across 34 categories, including Coca-Cola, Pepsi and Campa. Sizes, suggested prices and dietary classifications are illustrative. Verify each product, recipe, portion and price before making it available. The 16 photographed starters are copied to new restaurant menus. Additional items use category icons until a photo is assigned.

Select up to 100 new items across pages and choose **Review selected** to confirm a batch at suggested prices. Existing entries and local prices stay unchanged. For a custom price use **Add to menu** on an individual item. A root administrator can change global products and choose which products appear on future menus.

Owners can open **Roles & privileges** under Workspace or from Team. Choose any two roles, search a task or turn on **Differences only**. The guide explains the fixed permissions of each role. Owners can reassign restaurant staff in **Team**. Changing a role revokes that employee's sessions.

## Guest journey

[Scan](docs/previews/guest-scan.png) · [Menu](docs/previews/guest-menu.png) · [Build a combo](docs/previews/guest-combo.png) · [Checkout](docs/previews/guest-review.png) · [Order tracker](docs/previews/guest-tracking.png) · [Visit stamps](docs/previews/guest-visits.png) · [Surprise reveal](docs/previews/guest-reward.png)

Guests can open the link from their phone camera or use **Scan table QR** on the [restaurant directory](http://localhost:3000/restaurants). The in-app scanner reads a camera feed or a QR photo on the device. It accepts a known restaurant and a valid table number. For actual diners, open the staff workspace on your HTTPS site before generating QR codes. A code generated at localhost or 127.0.0.1 points back to the scanning device.

**Saved** remembers favorite dishes on this browser. Reloading the same table in the same tab restores the cart without storing the phone number or kitchen note. **Orders** separates active and archived bills and lets guests add items before service. **My visits** shows qualifying visits, available gifts and expiry.

## Local setup

Use Node 24, pnpm 11.24.0 and a running PostgreSQL 16 instance. The commands below assume a local database role matching your shell user. Change the URL for your own database credentials. Keep environment files outside version control.

```sh
pnpm install --frozen-lockfile
createdb tavlo
printf 'DATABASE_URL=postgresql://%s@localhost:5432/tavlo\n' "$USER" > apps/web/.env.local
pnpm db:migrate
TAVLO_SEED_DEMO=yes pnpm db:seed
pnpm dev
```

Run database creation, URL setup and demo seeding once on a fresh system. The demo seed creates the global catalogue, two restaurants and unique passwords in the local file `apps/web/.env.accounts`. It leaves existing accounts intact. For an existing database with a root account, run `pnpm db:migrate` and `TAVLO_SEED_DEMO=yes pnpm db:seed` once to install the starter flag and fill in missing product names. Existing menus and accounts stay intact. Then run `pnpm dev`.

Open [Tavlo](http://localhost:3000), [staff sign-in](http://localhost:3000/login), [registration](http://localhost:3000/signup) or [guest ordering](http://localhost:3000/restaurants). Stay on one host because browser cookies differ between localhost and 127.0.0.1.

For a fresh installation without demo restaurants, supply `TAVLO_ROOT_EMAIL` and `TAVLO_ROOT_PASSWORD` via environment variables and use `pnpm db:seed` without the demo flag. The seed only creates a root if one does not exist. An existing root password is never reset by seeding.

## Try a service

1. Sign in as the Spice Garden owner. Choose **Menu** to set a restaurant price or availability. **Global products** lets you add other dishes. Only root can edit the shared product definitions. In **Combos**, open **How to build a combo** for a worked example. Set a base price, create a required group, tick its dishes, then add optional groups and extra charges. **Delete** asks for confirmation and leaves existing orders intact.
2. Under **Surprise box**, select which dishes can be given away and how often. Under **Tables & QR**, filter the floor or search by number. Choose a table to switch between tickets, create an order for that table or show its QR. Previous and next step through the filtered tables.
3. As a guest, pick a dish or combo and place an order with a mobile number. The guest can edit combo selections in the cart and track the order without a staff account.
4. Open **Kitchen** with a kitchen account. Start the ticket and mark it ready. A cashier, manager or owner marks it served and records payment from **Orders**. The guest can then print a receipt.
5. Set a minimum visit amount, minimum redemption amount and gift validity under **Surprise box**. The default interval of eight grants a gift after seven qualifying bills. Redeem optionally at checkout or before service. Cancellation restores the gift subject to its original expiry. One mobile number can have one active ticket per restaurant.
6. Use **Purchases** to add suppliers and **Inventory** to add ingredients in whole base units. Create a purchase order, record a receipt and check the stock movements. Returns reverse the original quantities if stock is sufficient.

The [training area](docs/training.md) is a separate browser-only sandbox with a simulated shift. Its accounts, PINs, sample sales and integrations do not grant access to PostgreSQL records.

## Code and API

| Location | Responsibility |
| --- | --- |
| `apps/web/src/live` | Landing page, canvas particles, connected staff pages and guest checkout |
| `apps/web/components/ui` | shadcn/ui components |
| `apps/web/server/api.ts` | Hono JSON endpoints, sessions, permissions and restaurant access |
| `apps/web/server/service.ts` | Order and menu validation, password hashing, pricing and loyalty |
| `apps/web/server/schema.ts`, `apps/web/drizzle` | PostgreSQL definitions and versioned migrations |
| `apps/web/app/api/[[...route]]/route.ts` | Next.js Node handler for Hono under `/api` |
| `apps/web/app/training` | Standalone training entry points |

Hono runs in the same process and origin as the app. Send JSON on writes, or multipart `fields` (JSON) and `image` (file) for a product or menu photo. The client uses HTTP-only cookies for staff sessions and guest history. Individual restaurants are scoped by the API with user and organization checks. Direct database access is privileged.

| Endpoint under `/api` | Use |
| --- | --- |
| `POST /signup`, `POST /login`, `POST /logout`, `GET /me` | General tenant registration and staff sessions |
| `GET, POST /organizations`, `PATCH /organizations/{id}` | Root tenant administration |
| `GET /products` | Owner and manager catalogue. Returns `items`, `total`, `page`, `limit`, `categories`. Query with `q`, `category`, `diet`, `sort` (name, low, high), `page` (1-based) and `limit` (default 20, maximum 100). |
| `POST /products`, `PATCH /products/{id}` | Root-only writes. Set `starter` to include a product in future restaurant menus. |
| `POST /restaurants/{id}/menu/batch` | Owner or manager sends `ids` for up to 100 active products. Returns `added` and skips existing entries. |
| `POST /restaurants`, `PATCH /restaurants/{id}` | Add a location or update settings including rewards |
| `GET /restaurants/{id}/workspace` | Role-specific restaurant data |
| `PUT /restaurants/{id}/menu`, `PUT /restaurants/{id}/combos` | Local prices, display overrides, availability, tracked ingredient recipes and bundles |
| `DELETE /restaurants/{id}/combos/{combo}` | Remove a restaurant combo with an audit entry |
| `POST /restaurants/{id}/staff`, `PATCH /restaurants/{id}/staff/{user}` | Add staff, change a role or enable and disable access |
| `POST /restaurants/{id}/orders`, `PATCH /restaurants/{id}/orders/{order}` | Counter orders, preparation, settlement and cancellation |
| `POST /restaurants/{id}/orders/{order}/items`, `POST /public/restaurants/{id}/orders/{order}/items` | Append items or request a gift on an open ticket. Include a fresh request ID for each change. Reuse it on retries. |
| `PUT /restaurants/{id}/offers`, `DELETE /restaurants/{id}/offers/{offer}` | Managers and owners create, update, pause or delete weekday promotions. |
| `POST /restaurants/{id}/customers/{customer}/code` | A cashier, manager or owner issues a one-time code to a verified guest. |
| `POST /public/restaurants/{id}/history`, `POST /public/restaurants/{id}/wallet` | Link a phone with a one-time code on a new device or check eligibility on a recognized one. Fetch older orders using `GET /public/restaurants/{id}?before={number}`. |
| `POST /restaurants/{id}/{suppliers,supplies,purchases,stock}`, `PATCH /restaurants/{id}/purchases/{purchase}` | Purchasing and stock changes |
| `GET /public/restaurants`, `GET /public/restaurants/{id}`, `POST /public/restaurants/{id}/orders` | Guest directory, menu, visits and checkout |

See [integration tests](apps/web/tests/api.integration.ts) for request examples. Run `pnpm db:generate` after schema changes and review the generated migration before applying it.

## Verification

Use a separate PostgreSQL database with a name ending in `_test`. The API suite inserts isolated fixtures including a product used in the browser tests. Run it before the connected tests. Playwright starts the production server on port 3215 and uses installed Chrome locally or Chromium in CI.

```sh
createdb tavlo_test
export TEST_DATABASE_URL="postgresql://$USER@localhost:5432/tavlo_test"
DATABASE_URL="$TEST_DATABASE_URL" pnpm db:migrate
pnpm typecheck
pnpm test
pnpm test:api
pnpm build
pnpm test:e2e
```

## Production on Vercel

Use the repository root for the Vercel CLI link. In project settings, select Next.js, `apps/web` as the root directory, Node 24 and `syd1` (Sydney). Install from the workspace root with `cd ../.. && corepack pnpm install --frozen-lockfile` and build with `corepack pnpm build`. Functions run in the same region as the Supabase database and storage.

Keep local settings in `apps/web/.env.local`. Store production values in a private `apps/web/.env.prod` with file permissions `0600`. Both files are ignored by Git and the Vercel CLI. Set these variables separately in the Vercel **Production** environment. Leave production credentials out of previews.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL`, `TAVLO_DB_CA` | PostgreSQL transaction pooler URL and base64-encoded PEM of the database CA. The client verifies the certificate. |
| `TAVLO_SECURE_COOKIES` | Set to `true` over HTTPS. |
| `TAVLO_S3_ENDPOINT`, `TAVLO_S3_REGION`, `TAVLO_S3_BUCKET` | Supabase S3 endpoint, `ap-southeast-2` and the private `tavlo-products` bucket. Set the bucket before building to enable stored images. |
| `TAVLO_S3_ACCESS_KEY_ID`, `TAVLO_S3_SECRET_ACCESS_KEY` | Server-side access to product images. |

For first setup only, provide `TAVLO_ROOT_EMAIL` and a unique `TAVLO_ROOT_PASSWORD` in the private production file. Keep these off Vercel. Leave `TAVLO_SEED_DEMO` unset. Run the following from `apps/web` in a shell without environment overrides.

```sh
pnpm db:prod:migrate
pnpm db:prod:seed
pnpm storage:sync
```

The seed creates a root account and the global catalogue. It does not reset an existing password. Sign in and choose **Organizations → Add tenant** to create the first restaurant. Apply future migrations separately before releasing code that needs them. The server uses shared PostgreSQL rate limits and enforces roles in Hono. The application tables have row-level security enabled for direct Supabase clients.

The storage sync converts and verifies the built-in photo sheets and 16 dish photos. Root administrators can attach a JPG, PNG or WebP up to 4 MB and 20 megapixels in **Global products**. The API crops each photo to a 640 × 640 WebP under a new key. Restaurant-specific uploads keep the original product link. With no S3 bucket configured, development stores uploaded WebP bytes in PostgreSQL. Only product images are delivered publicly through `/media/products/{image}`. Vercel caches these files at the edge. Earlier images stay available to existing orders.

Review access controls, retention and database backups before commercial use.

The connected app requires a network connection. Staff confirm payments collected externally. Receipts are order summaries. A payment gateway, fiscal invoicing and automated SMS verification are outside this implementation. The original guest browser is recognized by a cookie. On a new device, staff must verify the phone manually before issuing a one-time code. The code expires in ten minutes and grants twelve hours of access to that customer's restaurant history.
