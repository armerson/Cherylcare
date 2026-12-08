# Vercel Fluid Active CPU audit (December 2026)

## Summary

CherylCare used about 49 minutes of Vercel Fluid Active CPU a month, but none of
its features need a server. Every page is a `'use client'` component. Auth,
data, cycle predictions, streaks, trend charts and the export/print view all run
in the browser against Firebase Auth and Firestore. Health data never passes
through Vercel.

The app is now a **Next.js static export** (`output: 'export'`). Vercel serves
plain HTML, JS and CSS from its CDN and **deploys no function**, so the expected
Fluid Active CPU is **0**.

## Where the CPU was going

Before this change the build already marked all 17 routes as static (`○`). Even
so, a standard Next.js deployment on Vercel puts the Next server in a function
as a fallback. That function still ran for:

| Request type | Why it hit the function |
|---|---|
| Unknown URLs (`/wp-login.php`, `/.env`, …) from bots and scanners | The App Router's not-found handling falls through to the function |
| `POST` requests with `Next-Action` headers (Server Action exploit probes, very common since the late-2025 React/Next RSC CVEs) | They are always handled by the server runtime |
| RSC and prefetch requests with unusual headers or query strings | Cache misses fall back to the function |
| `/` | Used a server-side `redirect()` |

With a static export there is no function to invoke. Unknown URLs get the static
`404.html`, and POSTs to static files are rejected at the edge.

## Route inventory

| Route | Needs a server? | How it works now |
|---|---|---|
| `/` | No | CDN redirect in `vercel.json` to `/dashboard`, with a client-side fallback |
| `/login`, `/signup` | No | Firebase Auth client SDK |
| `/dashboard`, `/check-in`, `/cycle`, `/trends`, `/insights`, `/pmdd`, `/hypermobility`, `/medications`, `/physio`, `/nutrition`, `/settings`, `/export`, `/more` | No | Client components; Firestore reads and writes from the browser; calculations in `src/utils/*` run client-side |
| API routes, middleware, Server Actions | None exist | n/a |

Cycle predictions (`src/utils/cycleCalculations.ts`), streaks, and the recharts
charts on `/trends` were already client-side. Nothing needed to move.

Server work that does exist runs in **Firebase Cloud Functions**
(`firebase/functions`: scheduled insights and cycle alerts, plus an
authenticated `onCall`). That is billed by Google, not Vercel. Its callable
checks `context.auth.uid`.

## Static export compatibility

Static export is compatible with the app. Constraints to keep in mind for future
work:

- Not available: middleware/proxy, route handlers (`app/api`), Server Actions,
  `cookies()`/`headers()`, ISR, `next/image` optimisation, and
  `headers`/`redirects`/`rewrites` in `next.config.js`. Headers and redirects
  live in `vercel.json` instead.
- `useSearchParams()` must stay inside `<Suspense>`, as it already is on
  `/check-in`.
- Adding a server feature later would bring back function CPU. Prefer a
  Firebase Cloud Function for that kind of work.

## Privacy: no public caching of health data

- The HTML, JS and RSC payloads are generic app shells with no user data. They
  are the same for every visitor and safe to cache.
- All health data comes straight from Firestore to the browser over HTTPS with
  the user's ID token. It never touches Vercel or its CDN cache.
- HTML is served with `Cache-Control: public, max-age=0, must-revalidate`, so
  deploys show up immediately. Hashed `/_next/static` assets are `immutable`.
- `X-Robots-Tag: noindex` and `robots.txt` keep the app out of search engines.
- On sign-out or session expiry, the in-memory store
  (cycle, check-ins, insights, settings) is now cleared (`clearUserData`).

## Dependency updates

| Package | Before | After | Notes |
|---|---|---|---|
| next | 14.2.5 | 16.5.1 | Critical advisories (middleware auth bypass, cache poisoning, RSC DoS/RCE family). With static export, no Next server runs in production. |
| react / react-dom | 18.3 | 19.3 | Required by Next 16 |
| firebase | 10.12 | 13.4 | Fixes undici, websocket-driver and protobufjs advisories |
| recharts | 2.12 | 3.11 | React 19 support. `/trends` uses only basic components. |
| eslint / eslint-config-next | 8 / 14 | 9 / 16 | `next lint` was removed in Next 16; uses `eslint.config.mjs` |
| `@grpc/grpc-js` (override) | 1.9.16 | 1.14.7 | Only used by Firestore's Node build, never bundled for the browser. The override clears the audit. |

`npm audit` result: **0 vulnerabilities**.

`firebase/functions` has no lockfile and pins `firebase-admin@12` and
`firebase-functions@5`. Upgrading those is a separate deploy to Google and was
left unchanged.

## Security review

### Changes in this PR

- **Security headers** (`vercel.json`):
  - HSTS
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'` (clickjacking)
  - `Referrer-Policy`
  - `Permissions-Policy`
  - COOP
  - A Content-Security-Policy that limits connections to Google, Firebase and
    reCAPTCHA hosts. `script-src` keeps `'unsafe-inline'` because a static
    export cannot use per-request nonces.
- **Auth error messages**: Firebase error codes are mapped to friendly, generic
  messages. Wrong email and wrong password show the same message, so the form
  does not reveal which accounts exist.
- **Signup**: minimum password length raised from 6 to 8. This affects new
  accounts only. `autocomplete` attributes were added so password managers work.
- **Error boundary**: stack traces are no longer shown to users in production.
- **AuthProvider**:
  - Redirects now read the live URL instead of a stale closure.
  - A Firestore error no longer leaves the app stuck on the loading screen.
- **App Check (bot protection)**: optional Firebase App Check with reCAPTCHA
  Enterprise, enabled when `NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY` is set.

### Already sound

- `firebase/firestore.rules` scopes every read and write to
  `request.auth.uid == userId` and denies everything else.
- The client-side route guard in `app/(app)/layout.tsx` is UX only. The real
  protection is the Firestore rules, which is the right model for this
  architecture.

### Recommended console settings (manual, not in code)

1. **Firebase Auth**
   - Turn on *Email enumeration protection*.
   - Set a *password policy* (minimum 8 or more characters) so the server
     enforces it as well as the form.
   - Add the production domain only under *Authorized domains*.
2. **App Check**
   - Create a reCAPTCHA Enterprise key for the production domain.
   - Set `NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY` in Vercel and redeploy.
   - Watch the App Check metrics for a few days, then **Enforce** it for
     Authentication and Cloud Firestore. Enforcing before the key is deployed
     would lock users out.
3. **Google Cloud API key**: restrict the browser API key to the production
   HTTP referrers and the Identity Toolkit, Token Service, Firestore and App
   Check APIs.
4. **Vercel**
   - Firewall: Bot Protection and AI Bots managed rules ("Log", then "Deny").
     Static requests cost no CPU, but this cuts edge request volume.
   - Use *Attack Challenge Mode* only during an incident.
   - Confirm the Functions tab shows **no functions** after deploying.

## Verifying after deploy

1. In the Vercel deployment's *Functions*/*Resources* tab, there should be no
   functions listed.
2. Over the next few days, *Observability → Fluid Active CPU* should fall to
   about 0.
3. Smoke-test on a phone:
   1. Log in.
   2. Do a check-in.
   3. Add and delete a cycle entry.
   4. Open trends (chart).
   5. Open insights.
   6. Use export/print.
   7. Sign out.
