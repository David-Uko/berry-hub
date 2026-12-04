# Berry Hub: project briefing for Claude

## Who you're working with
David (Jay) is learning app development and wants to be treated as a **beginner**.
- Explain every new concept in plain English: what it is, why we need it, where it fits.
- Work in small steps. Give at most 3 to 5 instructions at a time, then **wait for him to confirm** before the next major step.
- Before any task, say: what we're building, why, which files change, how to test it, what he should see.
- Inspect files before changing them. Never delete or overwrite work without explaining and asking first.
- Never claim something works until it has been run and tested.
- He is on **Windows, PowerShell, VS Code**. Give PowerShell commands (`Copy-Item`, not `cp`).

## What Berry Hub is
A marketplace app that connects buyers with local farmers, food producers and makers.
Founder: Ross Lanskail (caberryhub@gmail.com). Market: **Canada only** (launching in Greater Edmonton). Possible expansion to Europe later.
Reference documents: Berry Hub Business Plan, Project Overview, Producer Partner Pitch Deck (Ross's). They describe the vision.
**Where David's requirements differ from those documents, David's requirements win** (below).

## Decisions (updated 2026-12-04; these replace the 2026-11-28 decisions)
- **Phone app first** (iOS + Android), website later. Same codebase (Expo also runs on the web).
- **Removed on 2026-12-04: the connection-credits model.** No free credits, no buying credits, no credit ledger, no monthly plan, no paid "connect" step. Do not build any of it.
- **Account types:** picked in the Get Started slides: **Buyer**, **Seller** or **Both**. Buyers and sellers have separate dashboards and permissions (a "Both" user gets both). Admins manage everyone.
- **Business model (from David, replaces the documents' $1/$2 monthly idea):** buyers AND sellers pay **one yearly subscription of $5 CAD/year**, with a **7-day free trial**. A person who is both buyer and seller pays **once**.
- **Payments:** the trial and subscription use **Apple In-App Purchase** (iOS) and **Google Play Billing** (Android). Berry Hub never sees card details.
  - Needs an **Apple Developer account (not created yet)** and a **development build** (Expo Go can't do in-app purchases), so it is built **last** (Step 4).
  - The price is set in App Store Connect / Google Play Console. The app shows the store's price, never a hardcoded one.
  - Subscription status is **only trusted when Apple/Google confirm it to our server** (server-verified notifications, processed idempotently), never because the phone says so.
  - Website payments: decide when we build the website.
- **Email must be confirmed** before entering the app. Provide "resend confirmation email".
- **App flow:**
  1. Logo screen
  2. "Get Started" slides about Berry Hub; one slide lets the user pick Buyer / Seller / Both
  3. Sign up
  4. "A confirmation email has been sent to your inbox, kindly click it before it expires to continue"
  5. The email link reopens the app
  6. Start the 7-day free trial (tell users their information is never shared and they can cancel any time)
  7. Access to the app
- **Messaging:** anyone with an active trial or subscription can message any **Verified** seller. If their subscription expires, they can still read old chats but can't send new messages.
- **Seller verification:** after entering the app, sellers must submit full name, phone number, address, farm/company/organisation name, and 3-4 photos. Berry Hub verifies them within 1-2 days; approved sellers get a **Verified badge**. **Unverified sellers are hidden from buyers** (enforced with RLS, not just hidden in the app). Admins must be able to change verification status easily: in Supabase now, in the admin dashboard later.
- **To decide later:** what happens to a seller's storefront if the seller's own subscription expires.
- Ignore any "Nigerian marketplace" wording from older prompts; Berry Hub is Canadian.

## Design
White backgrounds with shades of green.
| Colour | Hex | Use |
|---|---|---|
| Dark green | `#173F17` | Headings and text |
| Green | `#488E1F` | Buttons and highlights |
| Light green | `#8CC63F` | Accents (decorative only; too pale for text on white) |
| White | `#FFFFFF` | Backgrounds |

- All colours live in `mobile/src/lib/theme.js`. Screens use `colors.*` from there, never their own hex codes.
- Logos are in `mobile/assets/images/`: `berryhub-icon.png` (1024px square, white background: app icon, native splash and in-app logo screen), `berryhub-mark.png` (mark only, transparent), `berryhub-logo-full.png` (mark + "BerryHub", Catalog header).

## Build order (current work)
1. **Step 1:** look (white + green theme) + logo screen. **Done** (2026-12-04, checked on David's phone in Expo Go; app icon and native splash only visible in a real build).
2. **Step 2:** Get Started slides + sign-up (Buyer/Seller/Both) + email confirmation.
3. **Step 3:** seller verification.
4. **Step 4:** subscription (7-day trial, $5 CAD/year, Apple/Google). Needs Apple Developer account + development build.

## Tech stack
| Part | Tool | Folder |
|---|---|---|
| Mobile app | Expo SDK 58, React Native 0.88, **JavaScript**, Expo Router (routes in `mobile/src/app/`) | `mobile/` |
| API server | Node.js + Express 5 (payments, webhooks, events, admin) | `server/` |
| Database, login, files | Supabase project **`berry-hub`**, id `pdftbjzwfixcybwotsmu`, region `ca-central-1` | `supabase/migrations/` |

- The app uses only the **publishable** Supabase key (in `mobile/.env.local`). The **secret** key lives only in `server/.env`. Never commit either `.env` file.
- Security is enforced with **Row Level Security** in Postgres, not by hiding buttons. RLS helper functions live in the `private` schema.
- Any schema change = a new file in `supabase/migrations/`, then run Supabase's security advisor.
- Expo changes between versions: check the docs for SDK 58 rather than relying on memory. Read `mobile/AGENTS.md`.
- **npm audit (2026-12-04):** cross-spawn updated to 7.1.2 (critical, fixed). Still open: minimatch (moderate), inside Expo's own `@expo/fingerprint` build tool, which runs only on the computer and is not in the phone app; no safe fix yet, so wait for an Expo update and recheck in Phase 11. **Never run `npm audit fix --force`**: it would downgrade Expo SDK 58 to SDK 52 and break the project.

## Current database (built and tested)
profiles (role buyer/seller/admin), categories, businesses (status pending/active/paused/rejected; PostGIS location), business_members, products, saved_businesses, blocks, conversations, messages (realtime), reports, analytics_events (server-only). Storage buckets: business-media, avatars. RPC: `nearby_businesses(lat, lng, radius_km, category_slug, search)`.

Planned changes: Step 2 needs a way to store "Both" (role is currently buyer/seller/admin). Step 3 needs seller verification details and a Verified status. Step 4 needs subscription records.

## Roadmap (12 phases from David's brief, updated 2026-12-04)
1. Planning: **done**
2. Dev environment: **done** (Node v26, Git, project installed, app runs in Expo Go).
3. UI foundation: main tabs done (Catalog, Sellers, Chat, Favorites, More). White + green theme and logo screen = Step 1. Get Started slides = Step 2.
4. Authentication: email/password sign-in, sign-up and reset done. To do (Step 2): Buyer/Seller/Both choice, confirmation-email screen, resend confirmation, email link reopens the app, block unconfirmed users. Also: reset-password deep link.
5. Profiles and dashboards: to do (buyer dashboard; seller dashboard; seller verification form = Step 3).
6. Listings and discovery: catalog and nearby search done. To do: hide unverified sellers + Verified badge (Step 3), seller product editor, photo uploads, map view, filters.
7. ~~Connection credits~~: **removed** on 2026-12-04.
8. Subscription (Step 4, built last): Apple In-App Purchase + Google Play Billing, 7-day free trial, $5 CAD/year, server-verified status.
9. Messaging: realtime chat done. To do: only users with an active trial/subscription can send, only to Verified sellers; read-only after expiry; unread badges, push notifications.
10. Admin: approve/report API routes done. To do: admin screens, seller verification queue, subscriptions view.
11. Security and testing: to do.
12. Deployment: to do.
