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

## Decisions made (2026-11-28)
- **Phone app first** (iOS + Android), website later. Same codebase (Expo also runs on the web).
- **Business model (from David, replaces the documents' $1/$2 monthly idea):**
  - Two account types chosen at sign-up: **Buyer** or **Farmer/Producer**. Separate dashboards and permissions. Admins manage both.
  - **Email must be verified** before using any protected feature (messaging, connecting, credits). Provide "resend verification email".
  - Every verified buyer gets **4 free connection credits**, once only.
  - "Connect with farmer" uses **1 credit** and opens a private conversation. Connecting to the same farmer again is free. A failed connection uses no credit. This must be **one atomic database function**, safe against double-clicks and simultaneous requests.
  - Credits are a **ledger** (a table of every grant and deduction), not a single editable number. Users can never write to it directly.
  - **Monthly and yearly subscription plans** that add credits. Prices, credit amounts, durations and the rule for unused credits are **stored in a `subscription_plans` table**, never hardcoded. Expired subscriptions block new connections but keep old chats.
  - Messaging is only allowed **after a connection exists**.
- **Payments (Phase 8, to confirm then):** Canadian dollars. Inside the iOS/Android app, digital purchases (credits, plans) normally must use Apple In-App Purchase or Google Play Billing (these include Apple Pay, cards and Google Pay). Stripe (cards, Apple Pay, Google Pay) and possibly PayPal (separate integration, since PayPal-on-Stripe isn't available to Canadian businesses) are for the website. Payment success is **only ever trusted from server-verified webhooks**, processed idempotently.
- Ignore any "Nigerian marketplace" wording from older prompts; Berry Hub is Canadian.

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

## Current database (built and tested)
profiles (role buyer/seller/admin), categories, businesses (status pending/active/paused/rejected; PostGIS location), business_members, products, saved_businesses, blocks, conversations, messages (realtime), reports, analytics_events (server-only). Storage buckets: business-media, avatars. RPC: `nearby_businesses(lat, lng, radius_km, category_slug, search)`.

## Roadmap (12 phases from David's brief)
1. Planning: **done**
2. Dev environment: Node v26 + Git installed. **Next: unzip the project, `npm install`, run the app in Expo Go.**
3. UI foundation: main tabs done (Catalog, Sellers, Chat, Favorites, More). To do: welcome/landing screen, pricing screen.
4. Authentication: email/password sign-in, sign-up and reset done. To do: Buyer/Farmer choice at sign-up, block unverified users, resend verification, reset-password deep link.
5. Profiles and dashboards: to do (buyer dashboard with credits; farmer dashboard).
6. Listings and discovery: catalog and nearby search done. To do: farmer product editor, photo uploads, map view, filters.
7. Connection credits: to do (ledger, atomic connect function, tests).
8. Payments and subscriptions: to do.
9. Messaging: realtime chat done. To do: require a connection, unread badges, push notifications.
10. Admin: approve/report API routes done. To do: admin screens, plans and prices editor, payments view.
11. Security and testing: to do.
12. Deployment: to do.
