---
name: bundle-posthog
description: Query PostHog for Bundle Events and pull all important product, traffic, funnel, engagement, account, UX health, and server-log metrics. Trigger this when asked to call PostHog, get PostHog stats/data, or build a health or analytics report for Bundle Events. For adding or debugging capture calls in code, use bundle-analytics-event; for organic-search SEO landing-page analysis only, use bundle-seo-posthog.
---

# Bundle PostHog

Read `docs/features/analytics.md`, `src/lib/posthog-logs.ts`, and `src/config/site.ts` in the Bundle Events checkout first so event names, properties, log attributes, and the production domain match the current codebase. Stay read-only unless the user explicitly asks to create or edit a PostHog insight or dashboard.

## Connect and query

1. **PostHog MCP (preferred):** Confirm the active project is Bundle Events, then inspect the two pinned dashboards (`Bundle Events : Trafic`, `Bundle Events : Comportement`) and run queries. Prefer PostHog's typed query tools (`query-trends`, `query-funnel`, `query-retention`, `query-lifecycle`, `query-paths`) for standard product analytics; use `execute-sql` (HogQL) for multi-event summaries, custom breakdowns, error grouping, and OpenTelemetry logs.
2. **REST / HogQL API fallback:** Only if MCP is unavailable and a read-only personal API key (`POSTHOG_PERSONAL_API_KEY`) and project ID (`POSTHOG_PROJECT_ID`) are available in the environment. Derive the EU app host from `POSTHOG_HOST` (`https://eu.i.posthog.com` -> `https://eu.posthog.com`) and call `POST https://eu.posthog.com/api/projects/<project_id>/query/` with `Authorization: Bearer <key>`. Never use `POSTHOG_PROJECT_TOKEN` (ingestion-only, cannot read queries) and never print secrets.
3. **No access:** State exactly what is missing (PostHog MCP connection, or `POSTHOG_PERSONAL_API_KEY` + `POSTHOG_PROJECT_ID`) and output the ready-to-run HogQL queries or PostHog insight definitions for the requested pillars.

## Bundle Events data hygiene (mandatory)

- **Production host only:** Verify observed `$host` values first and filter to the production host from `src/config/site.ts` (currently `bundleevent.me`). Exclude `localhost`, `127.0.0.1`, private IPs, and Vercel preview hosts (`*.vercel.app`).
- **Period:** Default to the last 28 complete days in `Europe/Paris` compared against the preceding 28 complete days, unless the user names another range (e.g. 7d, 14d, since a release tag).
- **Consent caveat:** `src/instrumentation-client.ts` initializes PostHog only when cookie `be-consent` is `granted`. Client metrics measure consented visitors only, never total site traffic (Vercel Web Analytics tracks cookieless traffic).
- **Anonymous users:** The app never calls `posthog.identify`, even for signed-in accounts. Count journeys by `$session_id` and note browser-scoped identity limits on unique visitors and retention.
- **URL privacy and normalization:** Strip query strings when grouping public pages (`/`, `/evenements`, `/actualites`, `/actualites/*`), collapse shared trip routes (`/<uuid>/*`) to `/:bundle`, and never output individual bundle UUIDs.
- **Data gaps:** Flag small samples (`n < 30`) and historical property rollouts (properties added later, such as `city`, `source`, `venue_provider`, appear empty/`null` before deployment).

## Important data to collect

Pull all seven pillars for a full snapshot, or focus on the pillars the user asked for. Always report current value, previous period, and delta (% or percentage points).

### 1. Traffic and acquisition (`Bundle Events : Trafic`)
- Unique visitors, unique sessions (`$session_id`), `$pageview` count, average `$session_duration`, and weekly lifecycle on `$pageview` (new, returning, resurrecting, dormant).
- Breakdowns: `$channel_type`, `$referring_domain`, UTM (`$entry_utm_source`, `$entry_utm_campaign`), normalized `$entry_pathname`, geography (`$geoip_country_code`, `$geoip_city_name`), `$device_type`, and `$browser`.

### 2. Core booking funnel and retention (`Bundle Events : Comportement`)
- Primary 1-day session funnel: `$pageview` on `/` -> `venue_selected` -> `departure_selected` -> `bundle_composed` -> outbound booking click (`transport_booking_opened` or `hotel_booking_opened`). Also report `booking_marked` (`item`: `outbound` | `hotel` | `return`, `booked`) as self-reported booking completion.
- Funnel conversion broken down by `$channel_type` / `$referring_domain` and `$device_type`.
- Weekly retention of bundle creators: first `bundle_composed` -> returning `$pageview`.

### 3. Search, trip composition, and customization
- **Discovery:** `venue_selected` by `source` (`search`, `home_ideas`, `events_page`), `venue_provider` (`ticketmaster`, `mapbox`, `osm`, `address`, `opendata`), top `city`, and `has_date`; `departure_selected` by `source` (`search`, `geolocation`, `geolocation_auto`, `home_address`, `home_address_auto`); `event_ideas_filtered` by `city` and `category`.
- **Trip shape:** `dates_selected` (`round_trip`, `same_day`, `nights`, `has_arrive_by`, `has_leave_after`) and `bundle_composed` (`round_trip`, `same_day`, `hotel_nights`, `city`, `venue_provider`, `outbound_mode`, `return_mode`, `preference`, plus median/mean `estimated_total_eur` excluding `null`).
- **Customization:** `preference_selected` (`fast`, `cheap`, `green`); `travel_option_selected` (`direction`, `transport_mode`); `transport_filter_changed` (`direction`, `modes`, `results` — flag zero-result filters where `results = 0`); `hotel_selected` (`has_price`, `has_rating`); `hotel_opt_in` (`enabled`); `hotel_availability_opened` (`provider`).

### 4. Outbound booking clicks (partner attribution)
- `transport_booking_opened` by `provider`, `transport_mode`, `booking_type` (`round_trip`, `one_way`), and `direction`.
- `hotel_booking_opened` by `provider`.
- State explicitly that these events measure outbound clicks to booking partners, not confirmed transactions.

### 5. Sharing, re-entry, accounts, and feedback
- **Sharing & saving:** `bundle_link_copied`, `bundle_shared`, `bundle_email_saved` (check `email_sent = false` rate), `bundle_opened` (`step`, `round_trip`), and `bundle_saved_to_account`.
- **Accounts & home address:** `signup_link_requested` -> `signup_completed` (`remember`), `login_succeeded` (`remember`), `password_reset_requested` -> `password_reset_completed`, `password_changed`, `profile_updated`, `home_address_saved`, `home_address_deleted`.
- **Feedback:** `feedback_quiz_opened` by `source` (`floating_button`, `end_popup`).

### 6. UX friction, JS errors, and Web Vitals
- **Frustration:** `$rageclick` and `$dead_click` grouped by normalized `$pathname` (collapse UUIDs to `/:bundle`).
- **Errors:** `$exception` (including `src/app/global-error.tsx`) daily trend and top exception types/messages with `$pathname`.
- **Performance:** `$web_vitals` p75 for LCP, INP, and CLS (plus FCP/TTFB if present) overall and by `$device_type`.
- **Paths:** Top `$pageview` navigation paths with bundle UUIDs collapsed to `/:bundle`.

### 7. Server-side operational logs (OpenTelemetry Logs, not events)
Query PostHog's **Logs** data plane (logger `posthog-bundle-events` from `src/lib/posthog-logs.ts`) — these never appear in the `events` table and are **not** gated by cookie consent:
- **`External API degraded` (`WARN`):** Group by `api.provider`, `api.degraded_reason` (`error` | `quota` | `circuit_open`), and `api.served_stale` (`true`/`false`). Highlight uncached failures (`api.served_stale = false`) first.
- **`Bundle saved` (`bundle.operation = create`):** Compare server-side bundle creations against client `bundle_composed` to estimate consented capture coverage.
- **`Bundle link email requested` (`bundle.operation = email_link`):** Check `email.delivery_succeeded` (`true`/`false`) for true email delivery health.

## Output format

1. **Scope header:** Active PostHog project, `$host` filter applied, exact `Europe/Paris` date range vs comparison range, and consent/anonymity caveats.
2. **Executive summary:** 3–5 highest-signal takeaways (biggest funnel drop-off, notable growth or regression, top UX/error issue, any degraded upstream provider).
3. **Structured tables:** One concise section per pillar with current count/rate, previous period, delta, and `n < 30` low-volume flags.
4. **Next actions:** Concrete, prioritized follow-ups tied to observed numbers and the right sibling skill when applicable (e.g. degraded provider -> `bundle-api-cache` / `bundle-hotels` / `bundle-transport-routing`, dead clicks -> `bundle-ui`, organic landing pages -> `bundle-seo-posthog`, missing tracking -> `bundle-analytics-event`).
