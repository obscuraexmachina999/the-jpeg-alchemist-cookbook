# Requirement: live authentication testing

**Status:** not run. **Superseded by
[`docs/LIVE-AUTH-VERIFICATION-CHECKLIST.md`](../LIVE-AUTH-VERIFICATION-CHECKLIST.md)**,
which keeps every check below and adds rows for the upload gateway, private
media and the API key change. Use that checklist. This page is kept for
history.

Everything here needs a real Supabase project with custom
SMTP and real inboxes. Nothing in this branch has sent an email or signed in to
the live project. Run it on **staging** first. Repeat the sign-up, reset and
deletion rows on live after launch, using disposable accounts.

## Preconditions

- [ ] Staging project built from `supabase/schema.sql`. Or a copy of `main`'s
      schema, plus `supabase/migrations/*` applied in order.
- [ ] Custom SMTP (Resend) connected and the domain verified: `supabase/EMAIL-SETUP.md`.
- [ ] The four branded templates pasted in, with the subjects from `EMAIL-SETUP.md`.
- [ ] **Confirm email** on. Site URL and Redirect URLs set to the staging site.
- [ ] `config.js` and the CSP `connect-src` in `index.html` point at the staging project.
- [ ] Test inboxes: two outside addresses that aren't on the Supabase team
      (for example Gmail and Outlook), plus an iPhone with Safari.

## Checks

Record date, tester, browser and result for each.

| # | Flow | Steps | Expected |
|---|---|---|---|
| 1 | Sign-up | Sign up with outside address 1 | Branded "Confirm your email" arrives within a minute and isn't in spam. The link returns to the site signed in (PKCE `?code=` is removed from the URL). The profile exists, with terms recorded. |
| 2 | Unconfirmed sign-in | Sign in before confirming | Clear "confirm your email" message. No session. |
| 3 | Link expiry and reuse | Use the confirmation link twice | The second use fails gracefully. |
| 4 | Password reset | "Forgot password" | Branded reset email. The link opens the set-password form (`?reset=1#account`). The new password works and the old one doesn't. |
| 5 | Email change | Change to outside address 2 | Both addresses get emails, and the change completes only after confirmation (secure email change on). |
| 6 | Invite | Invite from the dashboard | Branded invite. Accepting it lets the member set a password and accept the terms. |
| 7 | Terms gate | Sign in as a member whose `terms_version` is old | Terms bar shows. Posting, profile edits and uploads are refused until accepted, then work. |
| 8 | Suspension | Admin suspends a test member | That member can't post, edit their profile or links, upload, or replace files, but can still read, report and export. |
| 9 | Shared device | A signs in, makes a draft and signs out; B signs in | B never sees A's drafts, gear or favourites. "Sign out and clear cached account data" removes A's cached copy. |
| 10 | Two tabs | Sign out in one tab | The other tab drops to guest on its next action. No writes as the old member. |
| 11 | Sync conflict | Edit the same account on two devices, offline on one | A conflict message, no silent overwrite. "Download local drafts" and "Use server copy" both work. |
| 12 | Export | Account → Export | The JSON holds the member's own data and no other member's IDs or emails. |
| 13 | Account deletion | Delete a member with avatar, feed and recipe photos | Files are removed from Storage first, then the account. If files remain, deletion is refused with "retry". Afterwards the member can't sign in. |
| 14 | Rate limits | 6 reports in 10 minutes; posting twice within the post interval | Friendly limit messages. |
| 15 | Email rate limit | Trigger more than the configured emails per hour | Supabase's limit message shows. No crash. |
| 16 | Leaked-password protection | (If enabled) sign up with a known-breached password | Refused with a clear message. |
| 17 | CSP | Run flows 1–13 with DevTools open | No Content Security Policy violations in the console. |
| 18 | iPhone Safari | Flows 1, 4, 9 and 13 on a real iPhone | Same results. Number pickers usable. |

## Sign-off

The branch can go live only when 1–13 and 17 pass on staging, and 1, 4 and 13
pass again on live with disposable accounts.
