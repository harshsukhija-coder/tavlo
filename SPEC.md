# Tavlo Pulse product specification

See the [action guide](apps/web/GUIDE.md) for step-by-step instructions.

Tavlo gives each restaurant a menu, a dine-in order queue, purchasing and a loyalty programme. A shared product catalogue lets restaurants start with common dishes and choose their own prices and combos.

## Entry points

- The public landing page introduces the product, links to account creation and staff sign-in, and lets diners choose a restaurant. Decorative particles, the example kitchen ticket and the scrolling restaurant types respect reduced motion and a pause control.
- Staff use a responsive workspace. Navigation reflects the current account and restaurant. Phone users can open frequent tasks directly from the bottom bar.
- Guests use a table QR link or restaurant directory. Dine-in requires a mobile number and table number. No guest account or password is required.
- The separate training area uses example data in the browser. Its orders, staff, PINs, visits, subscriptions and integrations have no authority over database records.

## Landing page and motion

The landing page, sign-in, staff, guest and training screens share a browser appearance preference. Dark mode uses a black canvas and white primary controls. Light mode reverses those colours. Green highlights active controls, progress and small brand details. Photos retain their colour, and warnings and food labels keep their own status colours. Dark mode is the default.

The landing page pairs a vegetarian dish with a rotating record and an interactive sample ticket. Move the pointer over the record sleeve to tilt it. Use the previous and next controls to step through the sample order. The example ticket in the service walkthrough cycles through New order, Preparing and Ready to serve. Neither preview creates an order.

The canvas uses a lower particle count on phones and stops its frame loop outside the viewport. The pause button stops the continuous animations. Theme changes spread from the theme button in browsers that support view transitions. Reduced motion keeps the composition still and makes theme changes instant. Registration, sign-in, the demo and guest ordering remain accessible with motion disabled.

## Tenancy and roles

A root organization has administrative access across organizations. General organizations are isolated from one another. Restaurants belong to one organization. General owners can switch among their own restaurants. Assigned staff belong to one restaurant. A client-supplied identifier is never sufficient authorization.

| Account | Authorized work |
| --- | --- |
| Root owner | Inspect all restaurants, manage general tenants and global products, perform owner operations |
| General owner | Manage own restaurants, staff, settings, surprise pool, customer visit counts, menu, orders and purchasing |
| Manager | Run service, manage menu, view customers and reports, purchase stock and manage restaurant details |
| Cashier | Take orders, serve and settle, view guest visits, issue history codes |
| Kitchen | Read active tickets and preparation notes, advance preparation through Ready. No serving, prices, payments or customer contact data |
| Buyer | Manage ingredients, suppliers, purchase orders, returns and stock movements |
| Guest | Read published menus, place dine-in orders and retrieve history on recognized or staff-linked devices |

The owner-only Roles & privileges page compares two roles using the same role groups as the API. It shows active staff counts, a privilege filter and a differences-only view. Staff roles have predefined access. Owners can reassign staff to non-owner roles in their restaurant. Any reassignment revokes existing sessions. Root access is explained separately.

Sign-up always creates a general organization. Only root can change another organization's status. Disabling an account or tenant must stop access. The API enforces these checks independently of screen visibility.

## Menus and combos

The global catalogue contains canonical names, categories, dietary labels, photos and suggested prices in integer paise. Restaurant setup copies only active starter products into its menu. Owners and managers can add other items individually or in batches of up to 100. The server validates all selected products and skips existing entries in one transaction. Catalogue search, diet and category filters, sorting and pagination run in PostgreSQL. The product browser debounces searches and cancels stale requests. Workspace refreshes omit global product rows. Diner and counter menus render 36 dishes at a time. Restaurant changes affect only that menu. Disabling a global product prevents guests ordering it anywhere.

An owner or manager builds a combo with a name, description, base price and choice groups. Each group has a minimum, maximum, allowed dishes and optional per-selection surcharges. A group with one option and equal bounds specifies a fixed quantity. Optional groups have a minimum of zero. Repeated picks are allowed. At least one group must be required. Server validation and pricing use the current restaurant menu. Sold items keep their name and price snapshots. Owners and managers can delete a restaurant combo after confirmation. Deletion is scoped to that restaurant and recorded in the audit log. A deleted combo in a draft must be removed before checkout.

## Tables and guest navigation

The floor supports grid and list layouts, occupancy filters and number search. The selected table and filters are in the URL. Staff can step between matching tables, jump directly to a number, show or download the table QR, manage active tickets and open a new order with that table preselected.

Guests enter through a table link or the directory. The in-page scanner decodes video or a photo locally and builds a local route for a known restaurant and valid table. The phone navigation provides Menu, Saved, Orders and My visits. Favorites and opened gift states stay on the device. A tab-scoped cart stores selections and a retry key for that restaurant and table. Contact details and kitchen notes stay out of browser storage.

Combo selection presents one group at a time. Guests can change earlier choices, see extra charges and edit or remove a combo in the cart. The server checks the submitted total against its own price calculation and rejects a mismatch. Visible guest pages refresh order status every six seconds and refresh when the page returns to the foreground.

## Offers and product tracking

Restaurant overrides change the menu name, description or image while retaining the global product ID. Optional recipes specify whole base units per serving. Orders, combo selections, freebies and gifts consume ingredients atomically. A cancellation returns the saved quantities. A shortage rejects the entire order or addition.

Managers and owners can schedule a buy-and-get or percentage rule by weekday in Indian Standard Time. Each rule has eligible menu items or the whole menu, a quantity threshold and a minimum pre-discount bill. Free dishes can repeat per qualifying set. The highest percentage saving applies alongside eligible freebies. The API computes discounts in paise.

## Service and loyalty

1. The guest picks dishes and combo options, adds preparation notes, confirms the table and enters an Indian mobile number. The server recalculates totals and assigns a restaurant order number. A retry with the same submission key cannot create another order.
2. Guests, cashiers, managers and owners may add items until service. Existing prices and offer rules are preserved. A Ready ticket returns to Preparing for new items. Kitchen staff advance through Ready. Cashiers, managers and owners can mark Served and confirm payment. A cancellation requires a reason.
3. Name and date of birth are optional with a phone number. Only owners and managers see birthday dates. Customers has a Birthdays today filter. The discounted total must reach the owner's minimum at payment to earn one visit. A phone may have one active order per restaurant.
4. The default interval of eight issues an expiring gift at visits seven, fifteen and so on. Guests and cashiers choose whether to redeem. Only one available gift can be used per ticket and only when the redemption minimum is met. The server adds a random available dish from the owner's pool.
5. The guest sees Active and Archive separately. Prior orders are scoped to a restaurant and phone. Linking a new device requires manual phone verification and a one-time cashier code. The original guest device or linked device can view visits and gifts. Guests retain access to tickets placed on their own device.
6. Guests can open the surprise box to reveal their complimentary item. Once paid, guests and authorized staff can view, print or save a receipt with the restaurant, table, order number, sale time, dishes, amount and payment method.

## Purchasing

Each restaurant maintains suppliers, ingredients, units, minimum stock and a stock ledger. A purchase order holds one supplier and one or more lines with unit prices and quantities. Receiving increments stock once. Returning reverses the receipt once, provided stock remains nonnegative. Cancellation before receipt changes no stock. Adjustments require a reason. Ingredient and supplier references must belong to the selected restaurant.

## Implementation and verification

Next.js and shadcn/ui serve the screens. Hono handles same-origin JSON requests. Drizzle manages PostgreSQL schema and migrations. Staff sessions use opaque HTTP-only cookies, with only token digests stored. Order creation and stock receipts use transactions and row locks. The connected workspace requires a network connection. Payment methods record a staff confirmation only.

Vercel functions run in Sydney with Supabase PostgreSQL and private S3 storage. Rate limits are shared in PostgreSQL. Root administrators can upload product photos through a multipart request. The server validates and converts photos to WebP before serving them through a cacheable catalogue route. Loading screens display contextual tips and respect reduced motion.

Test role restrictions, cross-organization attempts, catalogue pricing and images, combo validation, table checkout, idempotent retries, cancellation, repeated reward cycles, receipt and return, desktop and mobile navigation, slow connections and reduced motion. Before a commercial rollout, complete backup and restore drills, payment integration and reviewed fiscal invoicing.
