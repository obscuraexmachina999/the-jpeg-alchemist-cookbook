# JPEG Alchemist CookBook

A small website for sharing film simulation recipes (Fujifilm-style in-camera settings) so anyone can browse them, copy them and use them.

No build step and no dependencies. It's plain HTML, CSS and JavaScript.

## What's in it

A starter library for Fujifilm X Series cameras, ready to grow. More recipes, including tested in-camera recipes of your own, drop straight into `recipes.js` (see *Adding your recipes*).

- **10 base recipes**: each built-in film simulation straight out of the camera (every tone adjustment at 0, white balance Auto), with notes on its look, best light, strengths and exposure starting points. Every other recipe links to the base it's built on
- **15 ready-to-shoot recipes** with full settings: 9 Kodak-inspired (Ektachrome 100SW, Kodachrome 64 and II, Kodacolor, ColorPlus, Gold 200, Platinum, Portra 160 and 400) and 6 Fujifilm-inspired (Astia Portrait, Classic Chrome Documentary, Fujichrome Slide, Pro Film, Provia Negative, Yosemite Velvia). Each has its look, mood, best light, strengths and limits, an exposure guide, how to shoot it and ratings
- **49 drafted recipes** across the Cine, Monochrome, Seasonal and Night collections. Starting settings were worked out from each described look and its base film simulation. They're marked **Drafted** until they've been tested on a camera; "Test and adjust" saves your own version as a draft
- **A Guide**, searchable, with a back link to the recipe you came from. Every setting name on a recipe page links to its glossary entry. It covers getting started, which settings and film simulations each X Series generation has, how the JPEG engine works, lenses, a profile of each film simulation, and a 16-topic glossary (white balance shift, dynamic range, highlight and shadow tone and more)

Every recipe records the body it was written on. Recipes written on older bodies (X-Trans I/II, such as the X-T1) show a note telling owners of newer bodies how to match them.

## What it does

- **Film-box tiles**: every recipe gets a colour-block "film box" icon in the style of the camera's film simulation menu, showing that recipe's own white balance and ISO (with a sample photo, the box sits in the corner)
- **Film simulation guide**: a strip of all 14 film simulations with a short description of each; tap one to see its recipes
- **Search and filter** by name, mood, film simulation, camera body, sensor, collection, and status (tested, drafted and needs testing, or idea)
- **Recipe page** with every setting laid out like the camera menu
- **Copy settings** as plain text (for notes or a message) and **copy a direct link** to any recipe
- **Favourites** saved in the visitor's browser
- **Photos**: upload your own sample photos to any recipe. The first is the card's cover and the recipe page has a gallery
- **Camera bodies**: every Fujifilm body with in-camera film simulations, grouped by sensor, with its processor (see `cameras.js`). Picking a body fills in the sensor and processor, and visitors can filter recipes by body or sensor
- **My lenses** tab: each visitor keeps a list of the lenses they own (saved in their browser). Those lenses show up as one-tap picks under "Lenses Used" in the recipe form, and each lens links to the recipes that use it
- **New recipe** form: visitors can draft their own recipes or tweak one of yours ("Use as starting point"). Drafts stay in their browser.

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

Bobby L. Banks Jr. · 170 Second St · PO Box 873 · Morton, WA 97356 · leakwiremedia@hotmail.com
Support: https://ko-fi.com/ghostsinthemachine1301/goal?g=42

Fujifilm, X-Trans and the film simulation names are trademarks of FUJIFILM Corporation. This project is independent and not affiliated with or endorsed by Fujifilm.
