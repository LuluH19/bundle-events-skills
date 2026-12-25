---
name: bundle-posthog
description: Query PostHog for Bundle Events and pull all important product, traffic, funnel, engagement, account, UX health, and server-log metrics. Trigger this when asked to call PostHog, get PostHog stats/data, or build a health or analytics report for Bundle Events. For adding or debugging capture calls in code, use bundle-analytics-event; for organic-search SEO landing-page analysis only, use bundle-seo-posthog.
---

# Bundle PostHog

Read `docs/features/analytics.md`, `src/lib/posthog-logs.ts`, and `src/config/site.ts` in the Bundle Events checkout first so event names, properties, log attributes, and the production domain match the current codebase. Stay read-only unless the user explicitly asks to create or edit a PostHog insight or dashboard.

## Connect and query

1. **PostHog MCP (preferred):** Confirm the active project is Bundle Events, then inspect the two pinned dashboards (`Bundle Events : Trafic`, `Bundle Events : Comportement`) and run queries. Prefer PostHog's typed query tools (`query-trends`, `query-funnel`, `query-retention`, `query-lifecycle`, `query-paths`) for standard product analytics; use `execute-sql` (HogQL) for multi-event summaries, custom breakdowns, error grouping, and OpenTelemetry logs.
2. **No MCP access:** Say so, and output the ready-to-run HogQL queries or insight definitions for the requested pillars. Do not call the REST API with the app's environment variables: `POSTHOG_PERSONAL_API_KEY` is a `person:write` key the app uses to delete people, and `POSTHOG_PROJECT_TOKEN` can only ingest.

## Bundle Events data hygiene (mandatory)

- **Production host only:** Verify observed `$host` values first and filter to the production host from `src/config/site.ts` (currently `bundleevent.me`). Exclude `localhost`, `127.0.0.1`, private IPs, and Vercel preview hosts (`*.vercel.app`).
- **Period:** Default to the last 28 complete days in `Europe/Paris` compared against the preceding 28 complete days, unless the user names another range (e.g. 7d, 14d, since a release tag).
- **Consent caveat:** The app loads PostHog only for visitors who accepted audience measurement. Client metrics measure consented visitors, never total site traffic.
- **Identity:** Signed-in visitors who consented are identified by their account UUID; everyone else is anonymous and counted per browser. Unique visitors and retention therefore mix the two. Report identified people separately (`is_identified = true`) when it matters, and never output account UUIDs.
- **URL privacy and normalization:** Strip query strings when grouping public pages (`/`, `/evenements`, `/actualites`, `/actualites/*`), collapse shared trip routes (`/<uuid>/*`) to `/:bundle`, and never output individual bundle UUIDs.
- **Data gaps:** Flag small samples (`n < 30`) and historical property rollouts (properties added later, such as `city`, `source`, `venue_provider`, appear empty/`null` before deployment).

## Important data to collect

Pull all seven pillars for a full snapshot, or focus on the pillars the user asked for. Always report current value, previous period, and delta (% or percentage points).

### 1. Traffic and acquisition (`Bundle Events : Trafic`)
- Unique visitors, unique sessions (`$session_id`), `$pageview` count, average `$session_duration`, and weekly lifecycle on `$pageview` (new, returning, resurrecting, dormant).
- Breakdowns: `$channel_type`, `$referring_domain`, UTM (`$entry_utm_source`, `$entry_utm_campaign`), normalized `$entry_pathname`, geography (`$geoip_country_code`, `$geoip_city_name`), `$device_type`, and `$browser`.

### 2. Core booking funnel and retention (`Bundle Events : Comportement`)
- Use the steps and window of « Parcours de réservation » in `docs/features/analytics.md`. Do not add `venue_selected` or `departure_selected` as steps: they happen in any order and can be prefilled, so an ordered funnel drops real conversions. Report them separately.
- Funnel conversion broken down by `$channel_type` / `$referring_domain` and `$device_type`.
- Weekly retention of bundle creators: first `bundle_composed` -> returning `$pageview`.

### 3. Search, trip composition, and customization
Take events and properties from the « Recherche » and « Voyage » tables of the doc. Answer:
- **Discovery:** How do visitors find their event and set their departure (separate clicks from prefilled values)? How many searches end with no result, an error, or suggestions but no selection?
- **Trip shape:** Which cities, transport modes, durations, and estimated totals (median, excluding `null`)?
- **Customization:** What do visitors change after the first proposal? Flag transport filters that return zero results.

### 4. Outbound booking clicks (partner attribution)
- Take events from the « Réservation » table. Break clicks down by provider, transport mode, and direction.
- State explicitly that these events measure outbound clicks to booking partners, not confirmed transactions. « J'ai réservé » is self-reported.

### 5. Sharing, re-entry, accounts, and feedback
Take events from the « Partage et sauvegarde » table, and account events from the introduction of the doc. Answer:
- **Sharing:** Which share methods are used, from which step, and how often are shared trips reopened? What share of `bundle_email_saved` has `email_sent = false`?
- **Accounts:** How many sign-up requests are completed, by method? How many password resets are completed?
- **Feedback:** Where is the quiz opened from?

### 6. UX friction, JS errors, and Web Vitals
- **Frustration:** `$rageclick` and `$dead_click` grouped by normalized `$pathname` (collapse UUIDs to `/:bundle`).
- **Errors:** `$exception` (including `src/app/global-error.tsx`) daily trend and top exception types/messages with `$pathname`.
- **Performance:** `$web_vitals` p75 for LCP, INP, and CLS (plus FCP/TTFB if present) overall and by `$device_type`.
- **Paths:** Top `$pageview` navigation paths with bundle UUIDs collapsed to `/:bundle`.

### 7. Server-side operational logs (OpenTelemetry Logs, not events)
Query PostHog's **Logs** data plane (logger `posthog-bundle-events` from `src/lib/posthog-logs.ts`) — these never appear in the `events` table and are **not** gated by cookie consent:
- **`External API degraded` (`WARN`):** Group by `api.provider`, `api.degraded_reason` (`error` | `quota` | `circuit_open`), and `api.served_stale` (`true`/`false`). Highlight uncached failures (`api.served_stale = false`) first.
- **`Bundle saved` (`bundle.operation = create`):** Compare server-side bundle creations against client `bundle_composed` to estimate consented capture coverage.
- **`Bundle link email requested` (`bundle.operation = email_link`):** `email.delivery_succeeded = true` means Brevo accepted the email, not that it reached the inbox. `false` means it was refused or Brevo is not configured.

## Output format

1. **Scope header:** Active PostHog project, `$host` filter applied, exact `Europe/Paris` date range vs comparison range, and consent/anonymity caveats.
2. **Executive summary:** 3–5 highest-signal takeaways (biggest funnel drop-off, notable growth or regression, top UX/error issue, any degraded upstream provider).
3. **Structured tables:** One concise section per pillar with current count/rate, previous period, delta, and `n < 30` low-volume flags.
4. **Next actions:** Concrete, prioritized follow-ups tied to observed numbers and the right sibling skill when applicable (e.g. degraded provider -> `bundle-api-cache` / `bundle-hotels` / `bundle-transport-routing`, dead clicks -> `bundle-ui`, organic landing pages -> `bundle-seo-posthog`, missing tracking -> `bundle-analytics-event`).
