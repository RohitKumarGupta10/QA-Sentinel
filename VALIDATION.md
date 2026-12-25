# V3.1 validation — run #79 repair

Observed from actual GitHub Actions logs for RohitKumarGupta10/QA-Sentinel run 51807781714:
- India: nine page failures due to redirection to us.quickheal.com; checkout timed out waiting for a cart POST. Two other tests passed.
- Global: two page failures due to the same destination; one other test passed.
- Report correctly detected twelve repeatedly failing checks. Dashboard build/deploy was skipped under the existing conditional configuration.
- Notification log explicitly reported that ACTIVEPIECES_WEBHOOK_URL was not set.

Changes:
- A precise precondition check classifies only the observed India/Global-to-US redirect as regional coverage blocked; never substitutes US content for the intended storefront. HTTP errors and other redirects still fail. STRICT_REGION=1 makes this redirect fail. Genuine checkout failures are not caught as skips; region precondition skip before wrong-store cart action is distinct.
- Report exposes blocked build status, skipped/incomplete totals, and warning state. The quality gate still fails for actual broken tests and missing results. Mixed failed/blocked is conservatively treated as broken.
- Pages enabled by default on main (opt-out DEPLOY_PAGES=false) and independent of quality-gate failure. Pages settings and environment approval still required. Missing email configuration warns, with payload artifact retained. Actual delivery errors remain failures.
- GitHub-only five-minute monitor uses cache-backed incident state; no Docker files. Regional block is not treated as a healthy target or recovery. Timely execution and cached state depend on GitHub.

Validation: npm typecheck, build, offline self-test including region classification and blocked-report behavior, Playwright enumeration, YAML and shell syntax, ZIP integrity. No new live browser tests, deployment, or emails were run. The first Actions run is needed to verify the regional-flow handling, selectors and Pages deployment. Original source had browser installation blocked in the build environment; the user's GitHub logs confirm browser tests ran there. The exact cause of regional routing is not established from the logs alone.
