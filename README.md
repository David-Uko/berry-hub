# Berry Hub

Local discovery marketplace connecting Greater Edmonton buyers with farmers, food producers and makers.

| Folder | What it is |
|---|---|
| `mobile/` | iOS + Android app: Expo (SDK 58), React Native, JavaScript, Expo Router |
| `server/` | Node.js + Express API: analytics events, admin moderation (uses the Supabase secret key) |
| `supabase/migrations/` | Database schema, security rules (RLS) and storage, in the order they were applied |

Backend: Supabase project `berry-hub` (ca-central-1, Canada).

## Run the app
```bash
cd mobile
npm install
cp .env.example .env.local
npx expo start
```
Scan the QR code with **Expo Go** (App Store / Play Store). Press `w` to open in a browser.

## Run the API
```bash
cd server
npm install
cp .env.example .env      # paste the Supabase secret key into SUPABASE_SECRET_KEY
npm run dev               # http://localhost:4000/health
```
Then set `EXPO_PUBLIC_API_URL=http://<your-computer-LAN-IP>:4000` in `mobile/.env.local` and restart Expo.

## Version 1 scope (core pilot)
Done: accounts + password reset, catalog search/filter/sort, nearby sellers (PostGIS), seller storefronts with Message / Call / Website / Directions, real-time chat, favourites, block & report, event tracking, admin approval API.

Next: seller onboarding + dashboard (storefront editor, products, photos), map view, reset-password deep link, account deletion, admin screens, push notifications.

Out of scope for pilot: checkout, payouts, delivery, subscriptions (later phase), sponsored campaigns (later phase).
