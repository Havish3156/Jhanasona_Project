# JhanaSona — Admin Panel & Backend

This is the Next.js + PostgreSQL backend that powers both the Android app and
the new iOS app, plus the admin panel used to manage products, trees, blogs,
banners, and orders.

## Running the server so phones on your Wi-Fi can reach it

By default `next dev` binds to all interfaces, but to be safe (and to make
sure your phone can connect over `http://192.168.0.7:3000`), start it with an
explicit host:

```bash
npm install
npm run db:init     # first time only — creates tables
npm run dev -- -H 0.0.0.0 -p 3000
```

Then confirm your laptop's local IP address is `192.168.0.7` (or update it if
it has changed):

- **Windows**: `ipconfig` → look for "IPv4 Address" under your Wi-Fi adapter
- **Mac**: `ipconfig getifaddr en0`
- **Linux**: `ip addr show`

Both the Android app (`RetrofitClient.BACKEND_BASE_URL`) and the iOS app
(`APIClient.defaultBaseURL`, editable in-app under Profile → Server Settings)
are configured to call `http://192.168.0.7:3000` by default. If your laptop's
IP address changes, update it in both apps.

## CORS

`next.config.js` already sends permissive CORS headers
(`Access-Control-Allow-Origin: *`) on all `/api/*` routes, so both the
Android and iOS apps can call the API directly from a physical device on the
same network — no extra configuration needed.

## Environment variables

Copy `.env.local.example` to `.env.local` and fill in:

- `DATABASE_URL` — your PostgreSQL connection string
- `JWT_SECRET` — used to sign auth tokens for `/api/auth/login` and
  `/api/auth/register` (used by both apps for account login/signup)
- Firebase service account variables — only needed for Android push
  notifications (FCM). Not required for the iOS app.

## API surface used by the mobile apps

| Endpoint | Used for |
|---|---|
| `GET /api/products` | Shop, Home featured products |
| `GET /api/products/:id` | Product detail (optional, apps also pass full object) |
| `GET /api/trees` | Adopt a Tree list |
| `POST /api/trees/:id/adopt` | Adopt / gift a tree |
| `GET /api/banners` | Home banner slider |
| `GET /api/blogs` | Journal / Community |
| `POST /api/auth/login` | Login (iOS uses this; Android uses Wix) |
| `POST /api/auth/register` | Sign up (iOS uses this; Android uses Wix) |
| `POST /api/orders` | Checkout / place order |
| `POST /api/fcm-tokens` | Android push token registration |
