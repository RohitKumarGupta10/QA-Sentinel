# Rohit QA Sentinel | Quick Heal website quality automation

Existing dashboard, Activepieces JSON and styled HTML email, two-build Playwright comparison and GitHub Pages deployment retained. This is an upgrade for `rohitqh10/flaky-test-finder`, not the older DRPS repo.

## 1. Deploy from GitHub (no local Playwright needed)

1. Download/unzip this package. Back up the existing repository (create a backup branch or download its ZIP).
2. In GitHub open **rohitqh10/flaky-test-finder → Code**. Upload the extracted contents at repository root, not the containing ZIP/directory. Root must contain package.json, package-lock.json, tests/, scripts/, config/ and .github/workflows/ci.yml. Include hidden .github and .gitignore; if browser upload omits hidden folders, use Add file → Create new file and paste .github/workflows/ci.yml separately. Replace existing files of the same name. Remove any obsolete workflows or duplicate tests from the previous version (review them first). Do not delete unrelated projects.
3. **Settings → Secrets and variables → Actions → Secrets → New repository secret**: ACTIVEPIECES_WEBHOOK_URL = existing published Activepieces webhook URL. Optional GROQ_API_KEY only if company policy permits external AI analysis of error details. RENEW_KEY is no longer used; no renewal key is submitted.
4. **Variables**: DEPLOY_PAGES=true. Optional STRICT_AUDITS=1 and STRICT_VALIDATION=1 make observational audit criteria and client-side form negatives strict; default is non-strict for these specific findings. Old MONITOR and NOTIFY_MONITOR variables are not used.
5. **Settings → Pages → Build and deployment → Source: GitHub Actions**. Ensure Actions and Pages deployment permissions are enabled.
6. **Actions → Rohit QA Sentinel - Build, Test & Report → Run workflow → full → Run workflow**. Inspect the seven matrix jobs and reports. A healthy manual full run intentionally sends no email. To verify the webhook without waiting for the next scheduled run, use an approved test recipient in the existing Activepieces flow and replay a sample payload (see below), not a production defect.
7. Open https://rohitqh10.github.io/flaky-test-finder/ after deploy. The page refreshes latest regression results every 30 seconds; this is NOT the one-minute monitor dashboard. Raw Playwright reports and screenshots are in GitHub Actions artifacts (access depends on repository visibility): download and unzip, open index.html. The public Pages dashboard contains only test titles, counts and verdicts, not raw traces/screenshots or AI diagnostics.

### Scheduled email behavior

| Trigger | Scope | Email |
|---|---|---|
| 10:00 AM IST (04:30 UTC) | Full, all 7 sites | Always, including success |
| 2:00 PM IST (08:30 UTC) | Full, all 7 sites | Always, including success |
| Push to main / same-repo PR | Smoke | Broken, flaky or infrastructure error only |
| Manual smoke or full | Selected scope | Broken, flaky or infrastructure error only |
| One-minute monitor | 16 configured important URLs | Newly confirmed incidents only |

GitHub schedules are best effort and may be delayed/dropped. Cancelled runs cannot guarantee email; fork PRs cannot use secrets and are excluded from notifications. Email sending depends on configured Activepieces and its Gmail action. Missing webhook configuration fails a notification that should send. A flaky result sends an email but does not fail the hard quality gate unless another test is broken. An intentional individual skip is visible, not treated as a pass. A missing/empty/all-skipped site is a synthetic BROKEN coverage failure; the report count includes that explicit pipeline check.

### Activepieces
Keep the existing webhook flow. Webhook trigger → Gmail Send Email (or Microsoft 365). Map subject to Webhook body.subject, HTML body to body.bodyHtml (plain text body.body fallback). The exact original top-level fields remain: status, subject, body, bodyHtml, scope, repo, branch, commit, runNumber, actor, event, runUrl, dashboardUrl, totals, broken, flaky, sites. The monitor uses the same structure and makes its scope clear. No need for another mail account or API key if the current flow is connected. An HTTP 2xx confirms webhook acceptance, not that Gmail actually delivered the email. No secrets in ZIP. Use a webhook test in Activepieces with a test recipient. Do not expose the webhook in repository files.

## 2. One-minute monitoring (continuous cloud host required)

GitHub Actions minimum schedule is 5 minutes, not one. Running a sleeping GitHub job all day is not recommended. The dependency-free Node monitor is packaged separately; ask your Quick Heal DevOps/IT team to deploy it to an approved always-on VM/container host with HTTPS outbound access and persistent storage. This does not require your laptop to be running.

On that host clone the upgraded repository; create a private .env from .env.example and set ACTIVEPIECES_WEBHOOK_URL. Run:

```sh
docker compose up -d --build
docker compose logs -f qa-monitor
```

Stop: `docker compose down` (do not add -v unless you intentionally want to erase alert state). Redeploy after changing inventory: pull changes, then rerun compose up. Docker volume qa-monitor-state keeps state.json and latest.json across container restarts. Run ONE replica only. For Node without Docker: use Node 22+ and a service manager such as systemd, set ACTIVEPIECES_WEBHOOK_URL and MONITOR_STATE_DIR to persistent private storage, then run node scripts/monitor.js. No npm install required for monitor.

* HTTP GET only, certificate validation enabled by default; checks response status, redirect destination, latency to headers and certificate expiry (when peer expiry is available). No browser, no forms, no checkout actions.
* 16 named key URLs every 60 seconds, bounded parallelism, no overlapping rounds. Slow/failed probes or host downtime may delay checks. All 30 URLs can be monitored by setting monitor=true on each, subject to company approval and host capacity.
* Default alert threshold 2 consecutive failures per URL (roughly 1–2 minutes after onset), 8 s response budget, 14-day certificate expiry warning. Override MONITOR_FAILURE_THRESHOLD=1 for alert on first failure, MONITOR_SLOW_MS, MONITOR_TLS_DAYS in compose environment.
* Persistently suppress additional emails for an ongoing incident per URL. A successful probe resets state; a later failure can alert again. Recovery itself does not email. Multiple new incidents in one round are grouped.
* If webhook fails, pending alerts retry on a subsequent round while issue remains active. Delivery is at-least-once; rare duplicate email is possible if host dies after webhook acceptance before saving state, or receiver times out after processing. A deleted volume resets suppression. For strict exactly-once email, add receiver idempotency at Activepieces.
* latest.json is a private latest snapshot on the monitor host; it does not publish to Pages. Set independent host liveness monitoring (otherwise a stopped service cannot alert). No always-on infrastructure or billing has been provisioned by this package.

## 3. Test coverage and inventory

Edit config/sites.json: keep site name/slug aligned with the seven existing GitHub matrix entries. Add page objects with name, path and kind (home, product, renew, download, form, content); emphasize exact approved paths. Optional expectedText (exact visible string), monitor, maxLoadMs, consentRequired. URLs entered are from your uploaded suite and supplied list; verify the paths, locators and redirects on the first run. No actual live result is assumed.

| Website | URLs |
|---|---:|
| Quick Heal India | 11 |
| Quick Heal Global | 3 |
| Quick Heal US | 2 |
| Seqrite | 5 |
| Guardian | 4 |
| Foundation | 2 |
| Academy | 3 |
| Total | 30 |

140 discovered browser tests per full build; two independent builds (280 planned executions). Smoke covers business page availability/content, customer/form validation without submission, guarded India cart/checkout. Full adds SEO title/language/heading/canonical, observed descriptions and accessible name/alt heuristics, mobile horizontal overflow at 390px, navigation timing/HTTPS/mixed content, page exceptions/headers observations, robots/sitemap discovery, and consent controls if detected. This is not a Lighthouse, WCAG compliance, PCI, security penetration test, CRM integration, payment or actual renewal success suite. Missing SEO descriptions/alt, console errors, headers and missing robots/sitemap are explicit observational attachments by default; STRICT_AUDITS=1 promotes selected findings to failures. Consent absence is annotated by default because location/configuration affects banner visibility; set consentRequired for mandatory banner. No consent acceptance/rejection requests are sent by tests. Timing is basic browser navigation, not Core Web Vitals.

## 4. Production safety

Every browser context blocks service workers and WebSockets. The shared network guard blocks non-read HTTP methods and common submission/payment URL paths. India checkout creates ONLY an isolated guest cart, allowing only the exact approved-origin Magento cart-add path POST; it never fills customer info, creates an order by design, clicks Proceed to Pay, enters payment or submits a renewal key. If checkout needs another POST or a different cart endpoint, the test fails rather than bypassing protection. Do not loosen the guard in production; confirm the actual backend cart behavior with the Magento team. Forms additionally block all outgoing browser requests before typing, block submit events, never click submit or press Enter, and use synthetic data only. Tests cannot guarantee all unknown third-party or server-side effects; review production endpoints with your owners. Execute real order/renew/CRM/consent persistence only on an authorized, isolated QA environment with sandbox integrations. This package contains no such transaction flow. A failed checkout now throws, so two failed builds are BROKEN, one failed and one passed is FLAKY. Quarantine is a run artifact/list, not an automatic disable mechanism; every test remains scheduled.

## 5. Validation and troubleshooting

`npm ci`, `npm run typecheck`, `npm run build`, `npm run validate:offline`, `npx playwright test --list --reporter=list` are run/checkable in GitHub; optional local commands if development support is available.

See VALIDATION.md for the actual checks executed for this ZIP. First CI run may expose site redirects, WAF, selector changes, load thresholds or server-side validation. Check failing step, screenshot and trace. Keep failures visible and update inventory/locators against approved behavior. Raw reports may contain page data; restrict repository visibility/artifact access and avoid publishing them publicly. Use company approval before sending errors to Groq.
