# Separate change: switch the live site to the publishable API key

**Status: prepared, not applied, not deployed.** This is a standalone change for
`main`, kept apart from the pre-production work so it can be reviewed and
released by itself. Nothing in this folder runs or changes anything.

## Why

Supabase supports the legacy `anon` and `service_role` JWT keys only until
**the end of 2026**. Its guidance gives no exact day, so treat it as "before
the end of December 2026" and do not wait for a reminder. The project already
has a publishable key (`sb_publishable_…`, visible in Settings → API Keys).
It is public by design and has the same privileges as the anon key: every
row-level security rule in `supabase/schema.sql` still applies.

## What changes

`0001-switch-to-publishable-key.patch` is a `git format-patch` of one commit
made on top of `main` at `c6626cb`. It changes **`config.js` only**:

- `supabaseAnonKey` becomes `sb_publishable_DDqDF2DYAOAmcVftS7_CrQ_bUH27Ew4`;
- the header comment explains where to find the key and that secret keys
  (`sb_secret_…`) never belong there.

The bundled `vendor/supabase.js` on `main` is supabase-js 2.120.1, which
recognises the new key format. No server, database or Auth setting changes.
`tests/check-config.test.js` checks the patch touches `config.js` only, applies
its key to a copy of the pre-production site, and checks that copy passes
`tools/check-config.mjs --expect production`. Applied to `main` it was checked
with `git am` (clean) in this round.

## How to review it

```sh
cp docs/changes/publishable-key/0001-switch-to-publishable-key.patch /tmp/   # the folder is not on main
git checkout -b review/publishable-key origin/main
git am /tmp/0001-switch-to-publishable-key.patch
git diff origin/main --stat     # config.js | 10 ++++++----
```

Confirm the key matches the one in the dashboard (Settings → API Keys →
Publishable key). It is not a secret, so this is safe to compare by eye.

## Before releasing it

1. **Verify on staging first** (checklist row D3). A staging build made with
   `tools/make-staging.mjs --key sb_publishable_…` (the *staging* project's
   publishable key) must pass A1, A4, B1 and C1. It must also pass C13 (a
   visitor sees signed media), which is the one path that relies on the
   Edge Functions accepting the new key format.
2. Run `node /path/to/pre-production/tools/check-config.mjs --expect production --dir .`
   on the patched `main` checkout. On `main` as it is today it reports exactly
   one problem, `index.html has no Content-Security-Policy connect-src`: the
   CSP arrives with the pre-production work. Any other problem (key, project,
   site address) blocks the release. Once both changes are on `main` it must
   print `OK` (the CI `config-guard` job runs it on every push).

## Releasing (only with approval)

Merge the one commit into `main` (as its own pull request). GitHub Pages
publishes it within a few minutes. Visitors' open tabs keep the old key until
they reload, which keeps working until Supabase retires the legacy keys.

Do **not** turn off the legacy keys in the dashboard in the same step. Wait
until the live site has run on the new key for at least a few days, then turn
them off as a separate, reversible change.

## Rolling back

`git revert <the commit>` on `main` restores the anon JWT. This works only while
the legacy keys are still enabled in the dashboard. If they have already been
turned off, turn them back on there first (Settings → API Keys → Legacy API
keys). That is reversible until Supabase retires them for good.

## Ordering with the pre-production work

This change is independent: it applies to `main` as it is today and does not
conflict with `claude/pre-production`, which leaves `config.js` untouched. If
it is released first, the pre-production merge keeps the new key. If the
pre-production work is released first, the patch still applies unchanged.
