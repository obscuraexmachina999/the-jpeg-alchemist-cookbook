# JPEG Alchemist CookBook

A small website for sharing film simulation recipes (Fujifilm-style in-camera settings) so anyone can browse them, copy them and use them.

No build step and no dependencies. It's plain HTML, CSS and JavaScript.

## What's in it

A starter library for Fujifilm X Series cameras, ready to grow. More recipes, including tested in-camera recipes of your own, drop straight into `recipes.js` (see *Adding your recipes*).

- **10 base recipes**: each built-in film simulation straight out of the camera (every tone adjustment at 0, white balance Auto), with notes on its look, best light, strengths and exposure starting points. Every other recipe links to the base it's built on
- **15 ready-to-shoot recipes** with full settings: 9 Kodak-inspired (Ektachrome 100SW, Kodachrome 64 and II, Kodacolor, ColorPlus, Gold 200, Platinum, Portra 160 and 400) and 6 Fujifilm-inspired (Astia Portrait, Classic Chrome Documentary, Fujichrome Slide, Pro Film, Provia Negative, Yosemite Velvia). Each has its look, mood, best light, strengths and limits, an exposure guide, how to shoot it and ratings
- **49 drafted recipes** across the Cine, Monochrome, Seasonal and Night collections. Starting settings were worked out from each described look and its base film simulation. They're marked **Drafted** until they've been tested on a camera; "Test and adjust" saves your own version as a draft
- **A Guide**, searchable, with a back link to the recipe you came from. Every setting name on a recipe page links to its glossary entry. It covers getting started, which settings and film simulations each X Series generation has, how the JPEG engine works, lenses, a profile of each film simulation, and a 16-topic glossary (white balance shift, dynamic range, highlight and shadow tone and more)

- **36 starting points for current bodies** in two collections: **Starting points** (one for each of the 21 factory film simulation modes, from Provia to FORTE CHROME) and **Film-inspired** (Portra, Gold, Ultramax, Ektar, Ektachrome, Kodachrome, Agfachrome, Superia, C200, Vision3, Tri-X, HP5 and Delta). Each names a fallback simulation for bodies without it. They're marked Drafted until tested in camera
- **Camera compatibility and fallbacks** in the Guide: which film simulations each X Series, GFX and X half body has, and what to do when one is missing

Every recipe records the body it was written on. Recipes written on older bodies (X-Trans I/II, such as the X-T1) show a note telling owners of newer bodies how to match them.

## What it does

- **Film-box tiles**: every recipe gets a colour-block "film box" icon in the style of the camera's film simulation menu, showing that recipe's own white balance and ISO (with a sample photo, the box sits in the corner)
- **Film simulation guide**: a strip of all 15 film simulations (through FORTE CHROME on the X-T6) with a short description of each; tap one to see its recipes
- **Search and filter** by name, mood, film simulation, camera body, sensor, collection, and status (tested, drafted and needs testing, or idea)
- **Recipe page** with every setting laid out like the camera menu
- **Copy settings** as plain text (for notes or a message) and **copy a direct link** to any recipe
- **Favourites** saved in the visitor's browser
- **Photos**: upload your own sample photos to any recipe. The first is the card's cover and the recipe page has a gallery
- **Camera bodies**: every Fujifilm body with in-camera film simulations, grouped by sensor, with its processor (see `cameras.js`). Picking a body fills in the sensor and processor, and visitors can filter recipes by body or sensor
- **My gear** tab: each visitor keeps a list of the cameras and lenses they own (saved in their browser, and synced when signed in). Their cameras are listed first in the camera pickers, and the first one is preselected for new recipes. Their lenses show up as one-tap picks under "Lenses Used" in the recipe form. Each item links to the recipes that use it
- **New recipe** form: visitors can draft their own recipes or tweak one of yours ("Use as starting point"). Drafts stay in their browser.
- **Accounts and community** (once switched on, see below):
  - sign up and sign in, with password reset
  - profiles with an About me, main camera, location, avatar, banner and a choice of six colour themes
  - a link-tree list of your other accounts, shown as buttons on your profile
  - a photo **Feed** with up to 4 photos per post, recipe tags, likes and comments
  - a **Forum** with categories, including **Places to shoot** (place name, region, best time, map link)
  - **sharing** a draft recipe with everyone, which adds it to the Community collection
  - **sync** of drafts, favourites and gear (cameras and lenses) across devices
  - reporting, an admin moderation panel, data export and account deletion
  - **legal pages**: Terms, Privacy, Community Guidelines, Copyright/DMCA, Cookies and Disclaimer

## The recipe template

Every recipe follows the same journal template, used on the recipe page, in the **New recipe** form and in **Copy settings**:

```
Recipe Name:
FilmSim Base:
Grain Effect:
Color Chrome Effect:
Color Chrome FX Blue:
White Balance:
White Balance Shift: Red (#) / Blue (#)
Dynamic Range:
Highlights:
Shadows:
Color:
Sharpness:
Clarity:
High-ISO NR:
Exp Comp:

Lenses Used:
Adjustments:


Field Notes:

(All values should be based on camera body)
```

Acros and Monochrome can take a colour filter: write `"Acros +Ye"`, `"Acros +R"` or `"Acros +G"` (same for Monochrome).

## Adding your recipes

All recipes are in **`recipes.js`**, in featured order. Drafted recipes carry `"concept": true` and `"drafted": true`. Once you've tested one and you're happy with its settings, update them and delete those two lines (and `draftWhy`) so it shows as tested. A recipe with `"concept": true` and no `drafted` shows as an idea with settings to come.

The easiest way:
1. Open the site and click **+ New recipe**
2. Fill in the form, then click **Copy as code**
3. Paste the copied text into the list in `recipes.js`

Only `name` and `filmSimulation` are required. Leave out any setting a recipe doesn't use.

**Recipes you got from someone else:** set `origin: "adapted"` and put their name in `credit` (and a link in `creditUrl` if you have one). The site shows "Recipe by …" on those.

**Photos:** in the recipe form, upload photos (or drag them in). The first one is the cover on the card; the recipe page shows them all in a gallery. Uploads are resized and kept in that browser only, so to show photos to everyone:
1. In the form, click **Download photos**. Each file is named after the recipe, e.g. `harbour-light-1.jpg`
2. Put those files in the `images/` folder
3. Click **Copy as code** and paste into `recipes.js`. The code already points at `images/harbour-light-1.jpg` and so on

In `recipes.js`, `image` is the cover and `photos` lists any extra photos, e.g. `image: "images/harbour-light-1.jpg", photos: ["images/harbour-light-2.jpg"]`.

## Camera bodies

`cameras.js` lists every body by sensor, newest first, with its processor. When Fujifilm releases a new camera, add it to the right sensor as `["Model", "Processor"]`.

## Viewing it

Open `index.html` in a browser. That's all; no server needed.

## Putting it online (free) with GitHub Pages

1. On GitHub, open the repository's **Settings → Pages**
2. Under **Build and deployment**, choose **Deploy from a branch**, pick your branch and the `/ (root)` folder, and save
3. After a minute the site is live at `https://<your-username>.github.io/<repository-name>/`

Note: GitHub Pages on a free account needs the repository to be public.

## Turning on accounts and the community

The site works without any of this. Community features need a free [Supabase](https://supabase.com) project (a hosted database with sign-in and file storage).

**Try it first:** set `demo: true` in `config.js`. You can then click through everything with pretend members. Nothing leaves the browser, and the first account you create there is an admin.

**For real:**

1. Create a project at supabase.com.
2. In the dashboard, open **SQL Editor**, paste all of `supabase/schema.sql` and run it. It creates the tables, security rules, forum categories and the `media` photo bucket, and already includes every file in `supabase/migrations/`. **On a project that is already live, don't rerun the whole schema:** apply only the migrations it hasn't had yet, in the order given in `supabase/migrations/README.md` (not quite filename order), and try them on a staging copy first. See `supabase/migrations/README.md`.
3. **Authentication → URL Configuration**: set **Site URL** to your site's address (e.g. `https://yourname.github.io/the-jpeg-alchemist-cookbook/`) and add the same address under **Redirect URLs**.
4. **Authentication → Providers → Email**: keep **Confirm email** on, and set up a custom email sender before inviting anyone outside the Supabase team. Without one, Supabase only delivers sign-up and reset emails to team members. The steps and branded email templates are in `supabase/EMAIL-SETUP.md`.
5. **Project Settings → API Keys**: copy the **Project URL** and the **publishable** key (`sb_publishable_…`) into `config.js` (and `siteUrl` too). Supabase supports legacy `anon` keys only until the end of 2026; both kinds work side by side until then. Never use a secret or `service_role` key here.
6. **Deploy the photo functions.** Three small Edge Functions handle photos: `media-upload` checks each file, removes hidden metadata (location, camera serial and so on) and enforces upload quotas before storing it; `media-sign` hands out 15-minute links to the photos the visitor may see; `media-janitor` is an owner-only tool that reports orphaned files and never deletes anything. With the [Supabase CLI](https://supabase.com/docs/guides/cli):
   ```bash
   supabase link --project-ref <your-project-ref>
   supabase secrets set ALLOWED_ORIGINS=https://yourname.github.io
   supabase functions deploy media-upload
   supabase functions deploy media-sign
   supabase functions deploy media-janitor
   ```
   `supabase/config.toml` keeps JWT verification off for all three (they check the caller themselves), so no extra flag is needed. Photos are private: the site shows them through short-lived signed links, and a hidden post's photos can't be fetched by visitors. Change the project URL in `connect-src` in `index.html`'s Content Security Policy to your own.
7. Sign up on your site, then make yourself an admin. In the SQL Editor run:
   `update public.profiles set is_admin = true where username = 'yourname';`
   Admins can pin, lock and hide posts, suspend accounts and work through reports in the Account tab.
8. For DMCA protection in the US, register a designated agent with the US Copyright Office (dmca.copyright.gov, small fee) and keep the details in the Copyright policy current.

The legal documents in `legal.js` are a solid draft, not legal advice: have a lawyer review them before launch. When you change the Terms or Privacy Policy, bump `version` in `legal.js` and update the matching database terms version through a reviewed migration. Signed-in members will be asked to accept the new version.

Photos are resized and re-encoded in the browser before upload, and the upload function strips any remaining metadata (EXIF, GPS, XMP, IPTC, comments) on the server, so location data never reaches storage. Each upload is limited to 5 MB after resizing. Moving an existing live project over is a staged process: see `docs/STAGING-DEPLOYMENT.md`.

## Lettering

The display type is two hand-drawn alphabets, traced into web fonts in `fonts/`:

- **Alchemist Swirl** (`AlchemistSwirl.woff2`): outlined capitals with curls and star sparkles. Used for the app name and page titles. It has capitals only, so lowercase text shows in capitals too.
- **Alchemist Brush** (`AlchemistBrush.woff2`): bold brush letters with square spirals, upper and lower case. Used for recipe names and section headings.

Both fonts contain only the letters A–Z (and a–z). Digits and punctuation, as in "Portra 400", fall back to the regular UI font. Body text, settings and forms stay in the UI font so they're easy to read. To change where each font is used, see the "Hand-lettered type" block at the end of `styles.css`.

## Colours and type

- **Scheme:** champagne gold letters (`--champagne`), royal purple borders (`--royal`) and midnight backgrounds (`--midnight`). It's used for text boxes, menus, tabs, filter chips and buttons. The variables are at the top of `styles.css`.
- **Typed input:** everything you type (search, recipe fields, lens names) uses Times New Roman at a comfortable reading size (`--font-input`).

## Copyright

© 2026 Bobby L. Banks Jr. All rights reserved. JPEG Alchemist CookBook, including its text, design, code and original recipes, is the work of Bobby L. Banks Jr. You're welcome to use the recipes on your own camera and to share photos made with them. Please don't copy, republish or sell the recipes, guide or app, in whole or in part, without written permission.

Bobby L. Banks Jr. · 170 Second St · PO Box 873 · Morton, WA 98356 · leakwiremedia@hotmail.com
Support: https://ko-fi.com/ghostsinthemachine1301/goal?g=42

Fujifilm, X-Trans and the film simulation names are trademarks of FUJIFILM Corporation. This project is independent and not affiliated with or endorsed by Fujifilm.
