# Pre-production remediation — phase 1

> **Consolidation note (claude/pre-production):** this is the Codex record, kept
> unchanged below. For the integrated status, what was reconciled, a bug found
> in this patch, and test results, see `docs/REMEDIATION-REPORT.md`. Open items
> are in `docs/requirements/`.


Audit baseline: upstream main commit c6626cb1317eab0a5ad6ce58498a369281d7710e.
Local implementation branch: codex/remediation-preprod. No live Supabase
queries, database changes, deployments or repository pushes were performed.

## Implemented
- Local guest data and each authenticated member's cached data are stored under
  separate keys. The old sync marker determines which legacy local data may be
  migrated; guest data is never silently imported into a member.
- Account changes invalidate pending sync operations, clear account-specific
  UI state, and do not reuse a previous member's private local data.
- A dirty local copy writes only against the server revision it last read.
  A conditional update uses the existing database-maintained updated_at field.
  Missing or outdated baselines stop on conflicts, rather than guessing which
  side is newer. A first insert never replaces an existing row.
- The account view offers local JSON (including recovery copies) export and an
  explicitly confirmed "Use server copy" action that preserves a recovery
  snapshot before replacing the local cache. There is no automatic merge or
  automatic guest import.
- Local photo references are exposed to the current draft set instead of
  loading object URLs for the entire legacy photo store. Account changes abort
  in-progress local photo edits. Automatic global pruning is disabled because
  one account's draft list cannot prove that another account's blob is unused.
- Uploads, post creation and recipe sharing capture the active identity and
  check it during asynchronous operations. Resized upload size is checked.
- Local storage failures are surfaced to the user.
- The offline regression suite and a proposed GitHub Actions workflow are added.

## Tests run locally
`node --test tests/*.test.js` — 12/12 passing with synthetic data, including
a simulated concurrent update and an account change while a write is pending.
Every root JS file and test file passes `node --check`.
The workflow has not run in GitHub. Browser tests and deployed database
permission tests have not been run.

## Limits and deployment precautions
- Existing legacy data may already have been mixed by the old behavior. Its
  history cannot be reconstructed reliably. Never assume old cached contents
  belong solely to the legacy marker; check them before publishing.
- Member data isolation is a user-interface and application safety boundary,
  not encryption or OS-level separation on a shared computer.
- Old browser-storage photo blobs and references are preserved to avoid
  irreversible loss. A shared-device cleanup and account-scoped photo database
  migration still require design and tests. The local JSON export includes
  references, not binary photos; use the recipe editor to download photos.
- A clean sync can pull the server's snapshot, but a dirty divergent snapshot
  stays blocked. Explicit recovery/safe merge improvements and guest import
  are deferred. Back up drafts and binary photos before using the server copy.
- Supabase CAS behavior depends on the existing updated_at trigger and grants
  being present in the deployed database. Verify against a disposable project.
- Do not deploy this patch without browser E2E checks covering anonymous data,
  sign-in, account switching, recovery copies, photos, sign-out and shared
  devices. Validate with production-like RLS settings in staging.
- Remaining audit work includes community RLS/moderation, private media
  architecture and cleanup, abuse controls, recipe schema validation, CSP,
  consent enforcement, full recovery and cross-browser testing.
