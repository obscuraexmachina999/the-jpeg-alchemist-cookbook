# Branded account email (Resend + Supabase Auth)

How the CookBook sends account emails: sign-up confirmation, password reset,
email change and invitations.

```
Visitor signs up on the site
  → Supabase Auth creates a secure, single-use link
  → Resend (SMTP) delivers it from auth@<your domain>
  → the member's inbox
```

**Why this matters:** without a custom SMTP sender, Supabase only delivers
auth emails to members of the Supabase project's own team. Everyone else's
confirmation and reset emails are refused. Email confirmation stays **on** in
production, so public sign-up can't work until this is set up.

## Now (before you own the domain)

1. **Create the Resend account** at resend.com (free plan). Don't add a domain yet.
2. **Leave Confirm email on** (Supabase → Authentication → Sign In / Providers → Email).
   Don't switch it off to work around missing email, and don't confirm accounts by
   hand: both let unverified addresses into the community.
3. **Don't add testers to the Supabase project team** to get emails delivered.
   Team membership gives dashboard access to the whole database.
4. **Hold wider sign-ups until SMTP is connected.** Anyone who signs up in the
   meantime keeps an unconfirmed account. Once SMTP works, signing up again with
   the same email should send them a fresh confirmation link. Check this as part
   of step 6 below.

## When the domain is bought

### 1. Verify the domain in Resend
- Resend → Domains → Add domain. Use a subdomain such as `mail.<domain>`,
  so the sending reputation is kept apart from your main domain.
- Add the DNS records Resend shows (SPF/MX on a `send.` subdomain, DKIM TXT)
  at your domain registrar, then press Verify. DNS can take minutes to hours.
- Also add a DMARC record (TXT on `_dmarc.<domain>`), starting with
  `v=DMARC1; p=none; rua=mailto:<an address you read>`.

### Staging: a separate sending subdomain (free)
Resend's free tier supports **three verified domains**, so staging can have its
own, for example `staging.<domain>`, verified the same way as above. Give it
its own sending key limited to that domain, use it only in the **staging**
Supabase project, and prefix the staging subjects with `[STAGING]`. Production
keeps `mail.<domain>`. This keeps staging mail from affecting production's
sending reputation and makes a mix-up visible. It still needs a domain you
own: don't buy one just for this. Other options are in row I10 of
`docs/MEDIA-HARDENING-PLANS.md`.

### 2. Create a sending key
- Resend → API Keys → Create, with **Sending access** only, limited to that domain.
- Paste it straight into Supabase in the next step. Never put it in `config.js`,
  the repository, an issue, or a chat. The site only ever holds the public anon key.
- If a key is ever exposed, delete it in Resend straight away and create a new one.

### 3. Connect Supabase to Resend
Supabase → Authentication → Emails → SMTP Settings → enable custom SMTP:

| Setting       | Value                                     |
|---------------|-------------------------------------------|
| Sender email  | `auth@<domain>` (or `auth@mail.<domain>`) |
| Sender name   | `JPEG Alchemist CookBook`                 |
| Host          | `smtp.resend.com`                         |
| Port          | `465`                                     |
| Username      | `resend`                                  |
| Password      | the Resend API key                        |

### 4. Paste in the branded templates
Supabase → Authentication → Emails → Templates. Paste each file's whole contents
and set its subject:

| Template        | File                                  | Subject                                          |
|-----------------|---------------------------------------|--------------------------------------------------|
| Confirm signup  | `email-templates/confirm-signup.html` | Confirm your JPEG Alchemist CookBook account     |
| Reset password  | `email-templates/reset-password.html` | Reset your JPEG Alchemist CookBook password      |
| Change email    | `email-templates/change-email.html`   | Confirm your new email address                   |
| Invite user     | `email-templates/invite.html`         | You're invited to the JPEG Alchemist CookBook    |

The templates use Supabase's `{{ .ConfirmationURL }}`, `{{ .SiteURL }}`,
`{{ .Email }}` and `{{ .NewEmail }}` variables. They work with the app's current
sign-in flow unchanged.

### 5. Rate limits
Supabase → Authentication → Rate Limits. With custom SMTP it starts at 30
emails an hour. Raise it to suit, but stay under Resend's free plan limits
(100 a day, 3,000 a month).

### 6. Test every email
- Check **Confirm email** is on.
- With an email address that isn't on the Supabase team: sign up, reset the password, and change the
  email, checking each message arrives (and not in spam) and that its link works.
- Invite a test address from Authentication → Users → Invite, and check the
  invitation arrives and its link lets the person set a password.

### 7. If the site moves to the new domain
- GitHub Pages: set the custom domain (repository Settings → Pages) and add the
  DNS records GitHub shows.
- Update `siteUrl` in `config.js`.
- Supabase → Authentication → URL Configuration: set the Site URL and add the new
  address to Redirect URLs.

## Receiving mail

Resend sends mail; it doesn't give you inboxes. `support@`, `legal@` and `admin@`
each need a mailbox or forwarding to an inbox you read, for example from the
domain registrar or a free forwarding service. Once they work, update the
contact addresses in `legal.js` and on the About page, which currently use
the Hotmail address.
