# Rohit QA Sentinel | Quick Heal website quality automation

Existing dashboard, Activepieces JSON and styled HTML email, two-build Playwright comparison and GitHub Pages deployment retained. This is an upgrade for `RohitKumarGupta10/QA-Sentinel`, not the older DRPS repo.

## 1. Deploy from GitHub (no local Playwright needed)

1. Download/unzip this package. Back up the existing repository (create a backup branch or download its ZIP).
2. In GitHub open **RohitKumarGupta10/QA-Sentinel → Code**. Upload the extracted contents at repository root, not the containing ZIP/directory. Root must contain package.json, package-lock.json, tests/, scripts/, config/ and .github/workflows/ci.yml. Include hidden .github and .gitignore; if browser upload omits hidden folders, use Add file → Create new file and paste .github/workflows/ci.yml separately. Replace existing files of the same name. Remove any obsolete workflows or duplicate tests from the previous version (review them first). Do not delete unrelated projects.
3. **Settings → Secrets and variables → Actions → Secrets → New repository secret**: ACTIVEPIECES_WEBHOOK_URL = existing published Activepieces webhook URL. Optional GROQ_API_KEY only if company policy permits external AI analysis of error details. RENEW_KEY is no longer used; no renewal key is submitted.
4. **Variables**: DEPLOY_PAGES=true (default enabled unless false). Optional STRICT_REGION=1 fails on known regional redirects; default reports blocked coverage. Optional STRICT_AUDITS=1 and STRICT_VALIDATION=1 make observational audit criteria and client-side form negatives strict; default is non-strict for these specific findings. Set MONITOR_ENABLED=false only to disable the new lightweight monitor.
5. **Settings → Pages → Build and deployment → Source: GitHub Actions**. Ensure Actions and Pages deployment permissions are enabled.
6. **Actions → Rohit QA Sentinel - Build, Test & Report → Run workflow → full → Run workflow**. Inspect the seven matrix jobs and reports. A healthy manual full run intentionally sends no email. To verify the webhook without waiting for the next scheduled run, use an approved test recipient in the existing Activepieces flow and replay a sample payload (see below), not a production defect.
7. Open https://rohitkumargupta10.github.io/QA-Sentinel/ after deploy. The page refreshes latest regression results every 30 seconds; this is NOT the five-minute monitor dashboard. Raw Playwright reports and screenshots are in GitHub Actions artifacts (access depends on repository visibility): download and unzip, open index.html. The public Pages dashboard contains only test titles, counts and verdicts, not raw traces/screenshots or AI diagnostics.

### Scheduled email behavior

| Trigger | Scope | Email |
|---|---|---|
| 10:00 AM IST (04:30 UTC) | Full, all 7 sites | Always, including success |
| 2:00 PM IST (08:30 UTC) | Full, all 7 sites | Always, including success |
| Push to main / same-repo PR | Smoke | Broken, flaky or infrastructure error only |
| Manual smoke or full | Selected scope | Broken, flaky or infrastructure error only |
| Five-minute monitor | 16 configured important URLs | Newly confirmed incidents only |

GitHub schedules are best effort and may be delayed/dropped. Cancelled runs cannot guarantee email; fork PRs cannot use secrets and are excluded from notifications. Email sending depends on configured Activepieces and its Gmail action. Missing webhook configuration produces a warning and retains a downloadable payload; no email is sent. A flaky result sends an email but does not fail the hard quality gate unless another test is broken. An intentional individual skip is visible, not treated as a pass. A missing/empty or entirely ordinarily skipped site is a synthetic BROKEN coverage failure. A known regional block is shown as blocked in build columns and counted as skipped/incomplete, not passed. A run with only coverage limits reports INCOMPLETE and gets a scheduled email, not a failure-only email. STRICT_REGION=1 treats the observed redirect as a hard failure.

### Activepieces
Keep the existing webhook flow. Webhook trigger → Gmail Send Email (or Microsoft 365). Map subject to Webhook body.subject, HTML body to body.bodyHtml (plain text body.body fallback). The exact original top-level fields remain: status, subject, body, bodyHtml, scope, repo, branch, commit, runNumber, actor, event, runUrl, dashboardUrl, totals, broken, flaky, sites. The monitor uses the same structure and makes its scope clear. No need for another mail account or API key if the current flow is connected. An HTTP 2xx confirms webhook acceptance, not that Gmail actually delivered the email. No secrets in ZIP. Use a webhook test in Activepieces with a test recipient. Do not expose the webhook in repository files.

## 2. Website monitoring (GitHub Actions only)

The new `.github/workflows/monitor.yml` runs Node HTTP/TLS checks on GitHub-hosted runners every five minutes (GitHub's minimum scheduled interval). No local computer, Docker, external server, browser or npm installation is required. GitHub scheduling is best effort and not guaranteed to run exactly every five minutes. It consumes Actions usage; check repository plan limits.

- 16 critical URLs are enabled in config/sites.json. Add monitor=true to approved pages to extend the inventory.
- Checks TLS, HTTP status, response latency and certificate expiry. The exact observed India/Global redirect to us.quickheal.com is marked a regional block, not a healthy regional page or confirmed outage. Other redirects and actual HTTP failures remain failures.
- Default confirmation threshold: two consecutive failed probes (roughly ten minutes if schedule is timely). Set MONITOR_FAILURE_THRESHOLD=1 for first-probe alert.
- GitHub cache restores incident state and saves a new snapshot after each check. Alerts are grouped, repeated alerts suppressed until recovery, and failed delivery remains pending. Cache eviction/expiration or cancelled runs can reset state; suppression is best effort, not exactly-once.
- Actions > QA Sentinel - Website Monitor has a summary and monitor-results artifact. The regression dashboard is not overwritten by monitor runs.
- Full regression stays at 10 AM and 2 PM IST. Set MONITOR_ENABLED=false to stop monitoring, or disable that workflow.
- A true regular one-minute cadence requires a separate approved scheduling service/always-on host; this package uses GitHub only.
- Delete obsolete Dockerfile.monitor, compose.yaml, .dockerignore and .env.example from your existing repository if present. They are not in this package and are not used.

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

Pages build/deploy is enabled by default and runs independently of the quality gate; set Pages source to GitHub Actions and configure environment permissions. The gate fails for real broken tests. Every browser context blocks service workers and WebSockets. The shared network guard blocks non-read HTTP methods and common submission/payment URL paths. India checkout creates ONLY an isolated guest cart, allowing only the exact approved-origin Magento cart-add path POST; it never fills customer info, creates an order by design, clicks Proceed to Pay, enters payment or submits a renewal key. If checkout needs another POST or a different cart endpoint, the test fails rather than bypassing protection. Do not loosen the guard in production; confirm the actual backend cart behavior with the Magento team. Forms additionally block all outgoing browser requests before typing, block submit events, never click submit or press Enter, and use synthetic data only. Tests cannot guarantee all unknown third-party or server-side effects; review production endpoints with your owners. Execute real order/renew/CRM/consent persistence only on an authorized, isolated QA environment with sandbox integrations. This package contains no such transaction flow. A failed checkout now throws, so two failed builds are BROKEN, one failed and one passed is FLAKY. Quarantine is a run artifact/list, not an automatic disable mechanism; every test remains scheduled.

## 5. Validation and troubleshooting

`npm ci`, `npm run typecheck`, `npm run build`, `npm run validate:offline`, `npx playwright test --list --reporter=list` are run/checkable in GitHub; optional local commands if development support is available.

See VALIDATION.md for the actual checks executed for this ZIP. Run #79 revealed India/Global redirected to US; checkout timed out awaiting the India cart request. The new guard stops before a cart action when this redirect occurs, and prevents auditing US content under India/Global. The precise cause of the redirect has not been confirmed; check with your Magento/CDN team. All other checkout errors still throw. Validate regional coverage through an approved regional runner or site-level region-selection mechanism; locale/timezone alone cannot change runner IP. Check failing step, screenshot and trace. Keep failures visible and update inventory/locators against approved behavior. Raw reports may contain page data; restrict repository visibility/artifact access and avoid publishing them publicly. Use company approval before sending errors to Groq.
