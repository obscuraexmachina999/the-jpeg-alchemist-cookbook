# Database migrations

Each file here is one reviewed change to the database, applied in filename order.
`supabase/schema.sql` ends with exact copies of all of them, so a **new** project
only needs `schema.sql`. `tests/db/run.sh` fails if a copy goes out of date.

| File | What it does |
|---|---|
| `202612180001_pre_production_hardening.sql` | Media paths must be the member's own upload folders; suspended members can't edit or upload; shared recipes validated on the server; report throttling; size caps on synced lists; hidden parents hide replies and comments; no likes on hidden posts; no reply edits in locked threads; admins can't suspend admins; advisor clean-up. |
| `202612190001_community_hardening.sql` | From the independent (Codex) review, reconciled with the file above: banned admins lose admin powers; posting needs the **current** terms accepted; parent visibility also applies to likes and 📸; no reply edits in hidden threads; per-author posting locks; reports serialised per reporter; account deletion refused while uploaded files remain; media-reference triggers on profiles, feed posts and shared recipes. |

## Applying to the live project

Nothing here has been run on the live project. When the branch has been reviewed:

1. Take a backup (Database → Backups) and a list of the files in Storage.
2. Run both files, in order, on a **staging** Supabase project made from the
   same `main` schema first. Then work through the live checks in
   `docs/REMEDIATION-REPORT.md` ("Live testing still needed").
3. Before running them on the live project, check that every member who should
   be able to post has accepted the current terms. Members who haven't will
   see the terms bar and can't post until they accept:

   ```sql
   select username, terms_version, accepted_terms_at from public.profiles
   where terms_version is distinct from '2026-12-17' or accepted_terms_at is null;
   ```

4. Run the files on the live project in the SQL editor, one at a time, in order.
   Both are safe to run twice.

Don't rerun the whole of `schema.sql` on the live project: use the migrations.

## When the Terms version changes

`can_post()` and `accept_terms()` in `202612190001` name the terms version
(`2026-12-17`). When `version` in `legal.js` changes, add a new migration that
updates both functions to the new version, and copy it into `schema.sql`.
