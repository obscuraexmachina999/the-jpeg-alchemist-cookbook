/*
 * ─────────────────────────────────────────────────────────────
 *  YOUR RECIPES LIVE HERE
 * ─────────────────────────────────────────────────────────────
 *  Add one object per recipe. Only `name` and `filmSimulation`
 *  are required; leave out any setting you don't use.
 *  All values should be based on camera body (put it in `cameras`,
 *  first body first). Sensor and processor are filled in automatically
 *  for any body listed in cameras.js; you can leave them out.
 *
 *  Template fields, in order:
 *    name                 Recipe Name
 *    filmSimulation       FilmSim Base  (Acros/Monochrome filters: "Acros +Ye", "+R", "+G")
 *    grainEffect          Grain Effect  "Off" | "Weak" | "Strong"
 *    grainSize                          "Small" | "Large"
 *    colorChromeEffect    Color Chrome Effect   "Off" | "Weak" | "Strong"
 *    colorChromeFxBlue    Color Chrome FX Blue  "Off" | "Weak" | "Strong"
 *    whiteBalance         White Balance  e.g. "Daylight", "Auto White Priority", "5200K"
 *    wbShiftRed           White Balance Shift: Red  (number, −9 to +9)
 *    wbShiftBlue          White Balance Shift: Blue (number, −9 to +9)
 *    dynamicRange         Dynamic Range  "DR100" | "DR200" | "DR400"
 *    highlight            Highlights   (number)
 *    shadow               Shadows      (number)
 *    color                Color        (number)
 *    sharpness            Sharpness    (number)
 *    clarity              Clarity      (number)
 *    noiseReduction       High-ISO NR  (number)
 *    exposureCompensation Exp Comp     e.g. "+1/3 to +2/3"
 *    lenses               Lenses Used  ["XF 23mm f/2", ...]
 *    adjustments          Adjustments  (text)
 *    notes                Field Notes  (text)
 *    image                Cover photo, e.g. "images/harbour-light-1.jpg"
 *    photos               More photos, e.g. ["images/harbour-light-2.jpg"]
 *
 *  Tip: use the "New recipe" button in the app to fill in a form,
 *  then "Copy as code" and paste the result into this list.
 *
 *  The three recipes below are SAMPLES to show the format —
 *  replace them with your own.
 */
window.RECIPES = [
  {
    id: "harbour-light",
    name: "Harbour Light",
    author: "You",
    origin: "original", // "original" = made by you, "adapted" = someone else's recipe you use
    credit: "",         // for adapted recipes: who made it, e.g. "Jane Doe"
    creditUrl: "",      // optional link to the original
    sensor: "X-Trans IV",
    cameras: ["X-T4", "X100V"],
    filmSimulation: "Classic Chrome",
    grainEffect: "Weak",
    grainSize: "Small",
    colorChromeEffect: "Strong",
    colorChromeFxBlue: "Weak",
    whiteBalance: "Daylight",
    wbShiftRed: 2,
    wbShiftBlue: -4,
    dynamicRange: "DR400",
    highlight: -1,
    shadow: 0.5,
    color: 2,
    sharpness: -1,
    noiseReduction: -4,
    clarity: -2,
    iso: "Auto, up to 6400",
    exposureCompensation: "+1/3 to +2/3",
    lenses: ["XF 23mm f/2", "XF 35mm f/1.4"],
    adjustments: "Under clouds, raise Color to +3 and drop WB shift Blue to −5.",
    tags: ["warm", "street", "summer"],
    bestFor: "Late afternoon sun, coastlines, sunny street scenes.",
    notes: "Sample recipe — replace with your own. Leans warm with soft highlights.",
    image: "" // optional: path or URL to a sample photo, e.g. "images/harbour.jpg"
  },
  {
    id: "night-tram",
    name: "Night Tram",
    author: "You",
    origin: "original",
    sensor: "X-Trans V HR",
    cameras: ["X-T5", "X100VI"],
    filmSimulation: "Eterna",
    grainEffect: "Strong",
    grainSize: "Large",
    colorChromeEffect: "Off",
    colorChromeFxBlue: "Strong",
    whiteBalance: "Fluorescent 1",
    wbShiftRed: -2,
    wbShiftBlue: 3,
    dynamicRange: "DR200",
    highlight: 0,
    shadow: 1,
    color: -1,
    sharpness: -2,
    noiseReduction: -4,
    clarity: 0,
    iso: "Auto, up to 12800",
    exposureCompensation: "0 to +1/3",
    lenses: ["XF 18mm f/1.4"],
    adjustments: "Under sodium street lamps, switch WB to 4000K.",
    tags: ["cinematic", "night", "cool"],
    bestFor: "City lights after dark, neon, rainy streets.",
    notes: "Sample recipe — replace with your own. Teal shadows, muted colour.",
    image: ""
  },
  {
    id: "paper-grey",
    name: "Paper Grey",
    author: "You",
    origin: "original",
    sensor: "X-Trans IV",
    cameras: ["X-Pro3", "X-E4"],
    filmSimulation: "Acros",
    monochromaticColor: "WC +1, MG 0",
    grainEffect: "Strong",
    grainSize: "Small",
    whiteBalance: "Auto",
    dynamicRange: "DR200",
    highlight: 1,
    shadow: 2,
    sharpness: 1,
    noiseReduction: -4,
    clarity: 3,
    iso: "Auto, up to 6400",
    exposureCompensation: "-1/3 to +1/3",
    lenses: ["XF 56mm f/1.2", "XF 23mm f/1.4"],
    adjustments: "Use the Acros +R variant for darker skies.",
    tags: ["black & white", "contrasty", "portrait"],
    bestFor: "Overcast days, portraits, architecture.",
    notes: "Sample recipe — replace with your own. Punchy blacks with a gentle warm tone.",
    image: ""
  }
];
