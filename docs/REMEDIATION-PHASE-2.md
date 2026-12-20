# JACB pre-production remediation — phase 2

> **Consolidation note (claude/pre-production):** this is the Codex record, kept
> unchanged below. For the integrated status, what was reconciled, a bug found
> in this patch, and test results, see `docs/REMEDIATION-REPORT.md`. Open items
> are in `docs/requirements/`.


Base audited upstream snapshot: c6626cb1317eab0a5ad6ce58498a369281d7710e.
This is a local candidate, not an upstream commit or production deployment.
Phase 1 account isolation and stale-sync protections are included.

## Changes
- Versioned SQL migration applies parent visibility to comments, forum replies,
  likes and thumbs; forbids edits to replies in locked/hidden threads; denies
  banned admins moderation; requires current accepted terms for posting,
  profile/link updates and storage replace; serializes per-author post throttles
  and limits reports (five/minute and 30/day; banned accounts can still report).
- Media references written to profiles, feed and shared recipes must point to
  the author's own bucket folder. New shared recipes use canonical uploaded
  paths; existing rows use the photos column, not arbitrary embedded URLs.
- Frontend accepts only known recipe fields with safe types, bounds and star
  ratings; malformed fields cannot crash the entire gallery. Guide attributes
  are escaped. Shared recipe photos cannot request arbitrary external hosts.
  External draft photo references do not publish; upload local copies with rights.
- Account deletion enumerates nested storage objects with pagination, checks
  failures and identity, and calls a guarded account deletion RPC only after
  cleanup. Partial media deletion on network failure is possible; retry.
- Basic CSP allows self-hosted scripts, blocks objects and external scripts,
  limits connection endpoints to this project's Supabase origin, permits inline
  styles and HTTPS images (local draft URL previews). Update CSP for staging
  and any future custom Supabase URL. Host headers should add frame-ancestors
  and other deployment protections; meta CSP cannot supply frame-ancestors.

## Mandatory staging gate — not run here
1. Snapshot database and Storage; use a separate Supabase project and test
   accounts A, B, moderator (then banned moderator), guest and old-terms member.
2. Apply base schema only to a fresh test project and then apply migrations in
   order. On existing staging, apply just outstanding migrations. Do not rerun
   base schema against a hardened deployment.
3. Verify guest/B cannot read a hidden post's comments or likes, or a hidden
   thread's replies or thumbs via direct data API. Admin can inspect those rows.
   Verify locked-thread reply update affects zero rows, hidden target likes
   and thumbs fail, banned admin RPC fails, and current terms are enforced.
4. Verify current terms acceptance, registration/email confirmation, own profile,
   posting, image uploads, sharing and moderation still work. Verify the report
   quotas with concurrent requests and normal posting concurrency. Test legacy
   malformed recipe JSON and confirm the gallery still renders.
5. Test storage deletion with more than one page of nested files, permission
   and network failure, retries and account switch; check direct deletion RPC
   refuses nonempty media folders. Run on disposable test accounts only.
6. Run end-to-end browser checks in staging, including auth redirects and browser
   console under CSP; change CSP connect-src to the staging project URL.
7. Validate migration against actual PostgreSQL/Supabase. Database policies and
   concurrency have NOT been executed in this workspace.

## Still blocking commercial/public launch
- Current media bucket is public. A previously known direct URL can still
  expose hidden or unshared media; the migration intentionally does not flip
  the bucket because the current frontend depends on public URLs. Supabase
  public downloads bypass Storage read policies. Design and test private media
  delivery with short-lived signed URLs or authorized downloads, parent-aware
  visibility, account-scoped cache handling and migration of old references.
  Do not assume the canonical path restriction fixes direct URL exposure.
- Old stored references, already mixed local data, and existing public URLs
  need separate inspection; no production rows were altered.
- Server accepts some malformed recipe shapes through direct API: client
  sanitization reduces rendering risk, but database-level recipe schema and
  payload quotas remain outstanding.
- RLS-filtered exports may omit interactions under hidden parents; design a
  private owner-only export RPC before relying on completeness.
- Auth, moderation, privacy/legal review, header configuration, backups and
  restoration, monitoring, mobile/browser and live database tests remain gates.
- CSP intentionally allows HTTPS images for local drafts; no broad assertion
  of tracking protection. No security guarantee or legal certification.

## Verification
19 offline Node regression tests (12 phase 1 + 7 phase 2) and JavaScript
syntax checks. The staging gate is a checklist, not a claimed test result.
