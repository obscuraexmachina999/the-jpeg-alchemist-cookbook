/*
 * ─────────────────────────────────────────────────────────────
 *  THE RECIPES
 * ─────────────────────────────────────────────────────────────
 *  Imported from "The Big FujiFilmSim Cookbook" (Fujifilm X-T1).
 *  Add one object per recipe. Only `name` and `filmSimulation`
 *  are required; leave out anything you don't use.
 *  All values should be based on camera body (put it in `cameras`,
 *  first body first). Sensor and processor are filled in
 *  automatically for any body listed in cameras.js.
 *
 *  Tip: use "New recipe" in the app, then "Copy as code", and paste here.
 *
 *  Template fields, in order:
 *    name                 Recipe Name
 *    filmSimulation       FilmSim Base  (Acros/Monochrome filters: "Monochrome +Ye", "+R", "+G")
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
 *    exposureCompensation Exp Comp     e.g. "+1/3 to +2/3 EV"
 *    lenses               Lenses Used  ["XF 23mm f/2", ...]
 *    adjustments          Adjustments  (text; one line per situation)
 *    notes                Field Notes  (text)
 *    image / photos       Cover photo / more photos, e.g. "images/kodak-gold-200-1.jpg"
 *
 *  Cookbook fields (all optional):
 *    base         true = a built-in film simulation with every adjustment at 0
 *    guide        id of its article in the Guide, e.g. "g-velvia"
 *    collection   "Base" | "Kodak" | "Fujifilm" | "Cine" | "Monochrome" | "Seasonal" | "Night" (see COLLECTIONS)
 *    concept      true = an idea from a collection (the book describes the look, not the settings)
 *    drafted      true = the idea has drafted starting settings: not from the book and not yet
 *                 tested on a camera. Shown as "Drafted"; test, adjust, then drop the flag.
 *    draftWhy     one line on how the drafted settings aim at the look
 *    tagline      one-line description
 *    palette, contrast, character, goodFor, strengths, avoid   lists of short phrases
 *    lighting, ratings    [["Golden Hour", 5], ...]  (stars out of 5)
 *    compare, howto       { intro, points: [...], outro }
 *    story                the background, as paragraphs/lists
 *    profile              { Contrast, Color, "Best Use" } from a collection's summary table
 *    tags                 mood words
 */
window.COLLECTIONS = [
  {
    "name": "Base",
    "title": "Base recipes",
    "about": "The X-T1's built-in film simulations, straight out of the camera: every tone adjustment at 0 and white balance on Auto. Each one is the starting point the other recipes build on, with notes on how it looks and where it shines.",
    "tip": "Learn a base simulation before tweaking it. Shoot it for a week in different light, then change one setting at a time."
  },
  {
    "name": "Cine",
    "title": "Cine Recipes",
    "about": "A curated collection of cinematic JPEG recipes designed to emulate the mood, contrast, and color grading associated with motion picture film. These recipes prioritize atmosphere over accuracy and are ideal for storytelling.",
    "tip": "Unlike traditional film recipes that emulate specific photographic emulsions, Cine Recipes borrow their visual language from motion pictures. Think in sequences rather than single frames. Favor layered compositions, natural light, and deliberate color palettes to create JPEGs that feel like stills from a film."
  },
  {
    "name": "Monochrome",
    "title": "Monochrome Recipes",
    "about": "A collection of black and white recipes inspired by classic photographic films, darkroom printing, documentary photography, and fine art monochrome. Each recipe emphasizes a unique tonal character while making full use of the Fujifilm X-T1's JPEG engine.",
    "tip": "Black-and-white photography succeeds through light, shape, texture, and timing rather than color. These recipes are starting points for different visual philosophies, from classic documentary work to dramatic noir. As your cookbook grows, each recipe can be expanded into its own detailed fact sheet with settings, sample images, and shooting techniques."
  },
  {
    "name": "Seasonal",
    "title": "Seasonal Recipes",
    "about": "Every season has its own palette, quality of light, and emotional atmosphere. This collection contains recipes designed to complement nature rather than fight it, allowing the X-T1's color science to adapt beautifully throughout the year.",
    "tip": "The best film recipe is often the one that complements the season's natural light. Spring favors softness, summer welcomes clean color, autumn thrives on warmth, and winter rewards restrained contrast. Rotating recipes with the calendar is one of the easiest ways to keep your Fujifilm X-T1 feeling fresh all year long."
  },
  {
    "name": "Night",
    "title": "Night Recipes",
    "about": "Night transforms familiar places into entirely different worlds. These recipes are designed to embrace artificial light, deep shadows, reflections, and the atmosphere that only appears after sunset.",
    "tip": "The Fujifilm X-T1 remains a capable night camera when used within its strengths. Rather than chasing maximum ISO, embrace available light, expose carefully, and let the atmosphere define the image. Night photography is less about seeing everything and more about revealing just enough."
  }
];

window.RECIPES = [
  {
    "id": "base-classic-chrome",
    "name": "Classic Chrome base",
    "collection": "Base",
    "base": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "The defining documentary Film Simulation of the Fujifilm X-T1.",
    "guide": "g-classic-chrome",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": 0,
    "color": 0,
    "profile": {
      "Simulation Type": "Color",
      "Saturation": "Low",
      "Contrast": "Medium-High",
      "Dynamic Feel": "Balanced"
    },
    "palette": [
      "Muted reds",
      "Deep but controlled blues",
      "Natural greens",
      "Neutral skin tones",
      "Reduced overall saturation"
    ],
    "contrast": [
      "Strong midtone separation",
      "Controlled highlights",
      "Rich shadow detail",
      "Smooth tonal transitions"
    ],
    "goodFor": [
      "Street photography",
      "Documentary photography",
      "Urban environments",
      "Travel",
      "Architecture",
      "Environmental portraits",
      "Everyday life",
      "Industrial scenes",
      "Overcast landscapes"
    ],
    "strengths": [
      "Beautiful muted colors",
      "Excellent tonal separation",
      "Outstanding JPEG quality",
      "Pleasing skin tones",
      "Handles cloudy weather extremely well",
      "Requires very little editing",
      "One of the most versatile simulations on the X-T1"
    ],
    "avoid": [
      "Bright flowers",
      "Tropical scenes",
      "High-saturation landscapes",
      "Commercial product photography",
      "Situations where vivid color is desired"
    ],
    "tags": ["documentary", "editorial", "timeless", "cinematic", "authentic", "understated"],
    "bestFor": "Street photography, Documentary photography, Urban environments, Travel",
    "lighting": [
      ["Overcast", 5],
      ["Morning", 5],
      ["Golden Hour", 4],
      ["Blue Hour", 5],
      ["Harsh Midday Sun", 3],
      ["Night Streets", 4]
    ],
    "ratings": [
      ["Everyday Use", 5],
      ["Street Photography", 5],
      ["Documentary", 5],
      ["Portraits", 4],
      ["Landscapes", 4],
      ["Night Photography", 4],
      ["JPEG Ready", 5]
    ],
    "adjustments": "Typical starting points:\nGeneral daylight: 0\nOvercast: +1/3 EV\nStreet: -1/3 EV\nMoody weather: -2/3 EV",
    "notes": "Classic Chrome is the backbone of the X-T1 recipe ecosystem. Learning how it behaves under different lighting conditions will make it easier to understand and use dozens of custom JPEG recipes.",
    "origin": "adapted"
  },
  {
    "id": "base-monochrome",
    "name": "Monochrome base",
    "collection": "Base",
    "base": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "The X-T1's neutral black-and-white Film Simulation, designed to emphasize light, shadow, texture, and composition.",
    "guide": "g-monochrome",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": 0,
    "profile": {
      "Simulation Type": "Black & White",
      "Contrast": "Medium"
    },
    "contrast": [
      "Neutral grayscale",
      "Balanced contrast",
      "Smooth highlight roll-off",
      "Natural shadow detail",
      "Even tonal transitions"
    ],
    "goodFor": [
      "Street photography",
      "Architecture",
      "Portraits",
      "Urban environments",
      "Fog",
      "Rain",
      "Industrial scenes",
      "Landscapes",
      "High-contrast lighting",
      "Texture studies"
    ],
    "strengths": [
      "Excellent tonal balance",
      "Highlights texture and shape",
      "Eliminates distractions caused by color",
      "Produces clean JPEG files",
      "Ideal for learning light and composition",
      "Excellent starting point for monochrome recipes"
    ],
    "tags": ["timeless", "minimalist", "documentary", "graphic", "fine art"],
    "bestFor": "Street photography, Architecture, Portraits, Urban environments",
    "lighting": [
      ["Overcast", 5],
      ["Morning", 5],
      ["Golden Hour", 4],
      ["Blue Hour", 4],
      ["Midday Sun", 4],
      ["Night Streets", 4]
    ],
    "ratings": [
      ["Street Photography", 5],
      ["Architecture", 5],
      ["Documentary", 5],
      ["Portraits", 4],
      ["Landscapes", 4],
      ["Fine Art", 5],
      ["Learning Composition", 5],
      ["JPEG Ready", 5]
    ],
    "adjustments": "Typical starting points:\nGeneral Use: 0\nBright Snow: +2/3 EV\nHigh Contrast: -1/3 EV\nFog: +1/3 EV\nNight: -2/3 EV",
    "notes": "If you're learning black-and-white photography, begin with the standard Monochrome simulation before experimenting with the Yellow, Red, and Green filter variants. Understanding the neutral rendering first makes it easier to appreciate how each filter changes the final image.",
    "origin": "adapted"
  },
  {
    "id": "base-monochrome-green",
    "name": "Monochrome + Green base",
    "collection": "Base",
    "base": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome +G",
    "tagline": "A monochrome simulation that brightens green tones while producing softer, more natural skin rendering.",
    "guide": "g-monochrome-green",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": 0,
    "profile": {
      "Simulation Type": "Black & White",
      "Virtual Filter": "Green",
      "Contrast": "Medium"
    },
    "contrast": [
      "Brightens green objects",
      "Improves foliage separation",
      "Softens skin texture",
      "Produces balanced grayscale",
      "Moderate overall contrast"
    ],
    "goodFor": [
      "Portraits",
      "Forests",
      "Gardens",
      "Parks",
      "Nature photography",
      "Botanical studies",
      "Environmental portraits",
      "Rural landscapes",
      "Wildlife habitats"
    ],
    "strengths": [
      "Excellent foliage detail",
      "Pleasant portrait rendering",
      "Smooth tonal transitions",
      "Natural grayscale appearance",
      "Ideal for outdoor photography",
      "Reduces harsh skin contrast"
    ],
    "avoid": [
      "Dramatic skies",
      "High-contrast architecture",
      "Graphic street photography",
      "Night photography",
      "Strong cloud formations"
    ],
    "tags": ["natural", "gentle", "organic", "calm", "balanced"],
    "bestFor": "Portraits, Forests, Gardens, Parks",
    "lighting": [
      ["Overcast", 5],
      ["Morning", 5],
      ["Golden Hour", 4],
      ["Midday", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "ratings": [
      ["Portraits", 5],
      ["Forests", 5],
      ["Nature", 5],
      ["Landscapes", 4],
      ["Street", 3],
      ["Architecture", 3],
      ["Night", 2],
      ["JPEG Ready", 5]
    ],
    "adjustments": "Typical starting points:\nPortraits: +1/3 EV\nForest: +1/3 EV\nGeneral Outdoor: 0\nBright Sun: -1/3 EV\nHeavy Shade: +2/3 EV",
    "notes": "When photographing forests, parks, or outdoor portraits on the X-T1, Monochrome + Green often provides the most natural-looking grayscale rendition by preserving detail in foliage while gently smoothing skin tones.",
    "origin": "adapted"
  },
  {
    "id": "base-monochrome-red",
    "name": "Monochrome + Red base",
    "collection": "Base",
    "base": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome +R",
    "tagline": "The highest-contrast monochrome option available on the Fujifilm X-T1, producing dramatic skies and bold tonal separation.",
    "guide": "g-monochrome-red",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": 0,
    "profile": {
      "Simulation Type": "Black & White",
      "Virtual Filter": "Red",
      "Contrast": "High"
    },
    "contrast": [
      "Deep, dark skies",
      "Brilliant white clouds",
      "Strong shadow separation",
      "Bright red and orange subjects",
      "Bold overall contrast"
    ],
    "goodFor": [
      "Landscapes",
      "Mountains",
      "Storm clouds",
      "Architecture",
      "Street photography",
      "Industrial scenes",
      "Desert environments",
      "Long exposures",
      "Fine art photography"
    ],
    "strengths": [
      "Maximum tonal contrast",
      "Spectacular skies",
      "Excellent cloud separation",
      "Strong architectural rendering",
      "Creates dramatic black-and-white images directly from the camera",
      "Excellent foundation for fine-art photography"
    ],
    "avoid": [
      "Portrait photography",
      "Soft, low-contrast scenes",
      "Dense forests",
      "Gentle documentary work",
      "Subjects requiring subtle tonal transitions"
    ],
    "tags": ["dramatic", "powerful", "graphic", "timeless", "high impact"],
    "bestFor": "Landscapes, Mountains, Storm clouds, Architecture",
    "lighting": [
      ["Overcast", 4],
      ["Morning", 5],
      ["Golden Hour", 5],
      ["Midday Sun", 5],
      ["Blue Hour", 3],
      ["Night", 3]
    ],
    "ratings": [
      ["Landscapes", 5],
      ["Architecture", 5],
      ["Street Photography", 5],
      ["Documentary", 4],
      ["Portraits", 3],
      ["Nature", 3],
      ["Fine Art", 5],
      ["JPEG Ready", 5]
    ],
    "adjustments": "Typical starting points:\nGeneral Outdoor: 0\nBright Sun: -1/3 EV\nLandscapes: -1/3 EV\nHigh Contrast: -2/3 EV\nStorm Clouds: -1/3 EV",
    "notes": "If you're photographing dramatic clouds, city skylines, or mountain landscapes with the X-T1, Monochrome + Red is usually the strongest monochrome choice. Its ability to darken blue skies and emphasize contrast creates images with exceptional visual impact straight out of the camera.",
    "origin": "adapted"
  },
  {
    "id": "base-monochrome-yellow",
    "name": "Monochrome + Yellow base",
    "collection": "Base",
    "base": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome +Ye",
    "tagline": "A balanced black-and-white simulation that gently increases contrast while preserving a natural tonal appearance.",
    "guide": "g-monochrome-yellow",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": 0,
    "profile": {
      "Simulation Type": "Black & White",
      "Virtual Filter": "Yellow",
      "Contrast": "Medium"
    },
    "contrast": [
      "Slightly darker blue skies",
      "Better cloud separation",
      "Natural grayscale rendering",
      "Gentle contrast increase",
      "Smooth highlight transitions"
    ],
    "goodFor": [
      "Street photography",
      "Documentary work",
      "Everyday photography",
      "Landscapes",
      "Architecture",
      "Travel",
      "Portraits",
      "Historic buildings",
      "Rural scenes"
    ],
    "strengths": [
      "Natural grayscale rendering",
      "Improved cloud definition",
      "Excellent tonal balance",
      "Suitable for nearly any subject",
      "Great all-purpose monochrome option",
      "Minimal risk of excessive contrast"
    ],
    "tags": ["classic", "balanced", "documentary", "natural", "timeless"],
    "bestFor": "Street photography, Documentary work, Everyday photography, Landscapes",
    "lighting": [
      ["Overcast", 5],
      ["Morning", 5],
      ["Golden Hour", 5],
      ["Midday Sun", 4],
      ["Blue Hour", 3],
      ["Night", 3]
    ],
    "ratings": [
      ["Street Photography", 5],
      ["Documentary", 5],
      ["Landscapes", 4],
      ["Architecture", 4],
      ["Portraits", 4],
      ["Nature", 4],
      ["Fine Art", 4],
      ["JPEG Ready", 5]
    ],
    "adjustments": "Typical starting points:\nGeneral Outdoor: 0\nBright Sun: -1/3 EV\nOvercast: +1/3 EV\nLandscapes: 0\nDocumentary: 0",
    "notes": "Monochrome + Yellow is the closest thing to an all-purpose black-and-white simulation on the X-T1. It delivers a traditional monochrome look with just enough additional contrast to give skies, architecture, and everyday scenes a little more depth without becoming overly dramatic.",
    "origin": "adapted"
  },
  {
    "id": "base-pro-neg-hi",
    "name": "Pro Neg Hi base",
    "collection": "Base",
    "base": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Pro Neg Hi",
    "tagline": "A professional portrait Film Simulation that increases contrast while preserving accurate color and natural skin tones.",
    "guide": "g-pro-neg-hi",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": 0,
    "color": 0,
    "profile": {
      "Simulation Type": "Color",
      "Saturation": "Low to Medium",
      "Contrast": "Medium"
    },
    "palette": [
      "Natural skin tones",
      "Controlled saturation",
      "Neutral whites",
      "Accurate reds",
      "Balanced blues",
      "Clean greens"
    ],
    "contrast": [
      "Higher contrast than Pro Neg Std",
      "Better shadow definition",
      "Slightly deeper blacks",
      "Crisp tonal separation",
      "Smooth highlight transitions"
    ],
    "goodFor": [
      "Outdoor portraits",
      "Environmental portraits",
      "Weddings",
      "Fashion photography",
      "Lifestyle photography",
      "Corporate headshots",
      "Street portraits",
      "Editorial photography",
      "Family photography",
      "Documentary portraits"
    ],
    "strengths": [
      "Excellent skin tones",
      "Increased contrast without oversaturation",
      "Strong facial definition",
      "Handles bright outdoor lighting well",
      "Produces polished JPEGs directly from the camera",
      "Excellent portrait simulation for available light"
    ],
    "avoid": [
      "Vivid landscapes",
      "Autumn foliage",
      "Dramatic sunsets",
      "Fine-art color work",
      "Subjects requiring maximum color saturation"
    ],
    "tags": ["professional", "clean", "modern", "confident", "refined"],
    "bestFor": "Outdoor portraits, Environmental portraits, Weddings, Fashion photography",
    "lighting": [
      ["Golden Hour", 5],
      ["Morning", 5],
      ["Midday Sun", 5],
      ["Overcast", 4],
      ["Studio Lighting", 5],
      ["Blue Hour", 3],
      ["Night", 3]
    ],
    "ratings": [
      ["Outdoor Portraits", 5],
      ["Weddings", 5],
      ["Lifestyle", 5],
      ["Fashion", 5],
      ["Studio", 4],
      ["Documentary", 4],
      ["Landscapes", 3],
      ["JPEG Ready", 5]
    ],
    "adjustments": "Typical starting points:\nOutdoor Portraits: 0\nBright Sun: -1/3 EV\nOvercast: +1/3 EV\nStudio: 0\nHigh Contrast: -1/3 EV",
    "notes": "If Pro Neg Std is the portrait simulation for soft, diffused light, Pro Neg Hi is its counterpart for brighter conditions. It adds just enough contrast to give faces definition while preserving the natural color and smooth tonal rendering that make Fujifilm portrait simulations so highly regarded.",
    "origin": "adapted"
  },
  {
    "id": "base-pro-neg-std",
    "name": "Pro Neg Std base",
    "collection": "Base",
    "base": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Pro Neg Std",
    "tagline": "The softest and most neutral color Film Simulation on the Fujifilm X-T1, designed to produce natural skin tones and gentle tonal transitions.",
    "guide": "g-pro-neg-std",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": 0,
    "color": 0,
    "profile": {
      "Simulation Type": "Color",
      "Saturation": "Low",
      "Contrast": "Low"
    },
    "palette": [
      "Natural skin tones",
      "Soft saturation",
      "Neutral whites",
      "Gentle reds",
      "Controlled blues",
      "Accurate greens"
    ],
    "contrast": ["Low overall contrast", "Smooth highlight roll-off", "Open shadows", "Excellent tonal gradation"],
    "goodFor": [
      "Portraits",
      "Weddings",
      "Family photography",
      "Lifestyle photography",
      "Newborn photography",
      "Fashion",
      "Indoor photography",
      "Studio work",
      "Environmental portraits",
      "Documentary portraits"
    ],
    "strengths": [
      "Beautiful skin tones",
      "Gentle highlight rendering",
      "Excellent shadow detail",
      "Wide tonal latitude",
      "Low contrast for flexible editing",
      "Professional portrait rendering",
      "Consistent JPEG quality"
    ],
    "avoid": [
      "Vibrant landscapes",
      "Autumn foliage",
      "Dramatic sunsets",
      "High-impact travel photography",
      "Subjects requiring bold color",
      "High-contrast architectural scenes"
    ],
    "tags": ["natural", "soft", "elegant", "calm", "professional"],
    "bestFor": "Portraits, Weddings, Family photography, Lifestyle photography",
    "lighting": [
      ["Soft Window Light", 5],
      ["Overcast", 5],
      ["Golden Hour", 5],
      ["Studio Lighting", 5],
      ["Midday Sun", 4],
      ["Blue Hour", 3],
      ["Night", 3]
    ],
    "ratings": [
      ["Portraits", 5],
      ["Weddings", 5],
      ["Family Photography", 5],
      ["Studio", 5],
      ["Lifestyle", 5],
      ["Documentary", 4],
      ["Landscapes", 3],
      ["JPEG Ready", 5]
    ],
    "adjustments": "Typical starting points:\nPortraits: +1/3 EV\nStudio: 0\nOvercast: +1/3 EV\nBright Sun: -1/3 EV\nIndoor: +1/3 EV",
    "notes": "Choose Pro Neg Std whenever natural-looking people are your priority. It produces some of the most flattering skin tones available on the X-T1, making it the preferred Film Simulation for portraits, weddings, and everyday photographs where realism matters more than vivid color.",
    "origin": "adapted"
  },
  {
    "id": "base-provia",
    "name": "Provia base",
    "collection": "Base",
    "base": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "tagline": "The default Film Simulation of the Fujifilm X-T1, delivering balanced color, natural contrast, and dependable results across nearly every photographic genre.",
    "guide": "g-provia",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": 0,
    "color": 0,
    "profile": {
      "Simulation Type": "Color",
      "Saturation": "Medium",
      "Contrast": "Medium"
    },
    "palette": [
      "Natural color reproduction",
      "Balanced saturation",
      "Accurate blues and greens",
      "Realistic reds",
      "Neutral white balance",
      "Consistent color across varied lighting"
    ],
    "contrast": ["Moderate contrast", "Smooth highlight roll-off", "Good shadow detail", "Wide tonal range"],
    "goodFor": [
      "Everyday photography",
      "Street photography",
      "Travel",
      "Portraits",
      "Landscapes",
      "Documentary work",
      "Family photography",
      "Architecture",
      "Events",
      "General outdoor photography"
    ],
    "strengths": [
      "Extremely versatile",
      "Accurate color reproduction",
      "Balanced saturation",
      "Pleasant skin tones",
      "Excellent highlight retention",
      "Reliable in changing light",
      "Outstanding JPEG quality",
      "Suitable for nearly every subject"
    ],
    "tags": ["natural", "honest", "versatile", "balanced", "timeless"],
    "bestFor": "Everyday photography, Street photography, Travel, Portraits",
    "lighting": [
      ["Sunrise", 5],
      ["Golden Hour", 5],
      ["Overcast", 5],
      ["Midday Sun", 5],
      ["Blue Hour", 4],
      ["Night", 4]
    ],
    "ratings": [
      ["Everyday Photography", 5],
      ["Street Photography", 5],
      ["Travel", 5],
      ["Portraits", 5],
      ["Landscapes", 5],
      ["Documentary", 5],
      ["Events", 5],
      ["JPEG Ready", 5]
    ],
    "adjustments": "Typical starting points:\nGeneral Use: 0\nBright Sun: -1/3 EV\nOvercast: +1/3 EV\nSnow: +2/3 EV\nHigh Contrast: -2/3 EV",
    "notes": "If you can only choose one Film Simulation for an entire day of shooting, Provia is the safest and most versatile option on the X-T1. Its balanced color and dependable tonal rendering make it equally comfortable photographing people, places, and everyday moments with little need for post-processing.",
    "origin": "adapted"
  },
  {
    "id": "base-sepia",
    "name": "Sepia base",
    "collection": "Base",
    "base": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Sepia",
    "tagline": "A warm-toned monochrome simulation inspired by traditional sepia photographic prints, giving images a timeless and nostalgic appearance.",
    "guide": "g-sepia",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": 0,
    "profile": {
      "Simulation Type": "Toned Monochrome",
      "Toning": "Warm Brown",
      "Contrast": "Medium"
    },
    "contrast": [
      "Warm brown highlights",
      "Rich bronze midtones",
      "Soft brown shadows",
      "Gentle contrast",
      "Smooth tonal transitions"
    ],
    "goodFor": [
      "Historic architecture",
      "Antique vehicles",
      "Museums",
      "Rural landscapes",
      "Old barns",
      "Vintage portraits",
      "Historical reenactments",
      "Still life photography",
      "Travel photography",
      "Personal documentary projects"
    ],
    "strengths": [
      "Distinct vintage appearance",
      "Warm, inviting tones",
      "Strong storytelling potential",
      "Excellent for historical subjects",
      "Produces finished JPEGs without editing",
      "Creates a unique aesthetic rarely seen in modern photography"
    ],
    "avoid": [
      "Commercial photography",
      "Product photography",
      "Landscapes emphasizing natural color",
      "Modern architecture",
      "Scientific documentation",
      "Subjects requiring accurate color reproduction"
    ],
    "tags": ["nostalgic", "historic", "warm", "romantic", "timeless"],
    "bestFor": "Historic architecture, Antique vehicles, Museums, Rural landscapes",
    "lighting": [
      ["Overcast", 5],
      ["Morning", 5],
      ["Golden Hour", 5],
      ["Midday Sun", 3],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "ratings": [
      ["Historic Architecture", 5],
      ["Vintage Portraits", 5],
      ["Museums", 5],
      ["Rural Landscapes", 4],
      ["Street Photography", 3],
      ["Modern Architecture", 2],
      ["Commercial Work", 1],
      ["JPEG Ready", 5]
    ],
    "adjustments": "Typical starting points:\nGeneral Use: 0\nPortraits: +1/3 EV\nOvercast: +1/3 EV\nBright Sun: -1/3 EV\nHigh Contrast: -2/3 EV",
    "notes": "Use Sepia when the mood matters more than realism. Its warm brown toning can instantly transform a modern photograph into one that feels like it belongs in a family archive or an old history book, making it one of the X-T1's most distinctive creative tools.",
    "origin": "adapted"
  },
  {
    "id": "base-velvia",
    "name": "Velvia base",
    "collection": "Base",
    "base": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Velvia",
    "tagline": "The most vivid and saturated Film Simulation available on the Fujifilm X-T1.",
    "guide": "g-velvia",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": 0,
    "color": 0,
    "profile": {
      "Simulation Type": "Color",
      "Saturation": "Very High",
      "Contrast": "High"
    },
    "palette": [
      "Extremely vibrant colors",
      "Deep blues",
      "Rich greens",
      "Intense reds",
      "Brilliant oranges",
      "Strong yellows"
    ],
    "contrast": ["High overall contrast", "Deep shadows", "Bright highlights", "Strong separation between colors"],
    "goodFor": [
      "Landscapes",
      "Mountains",
      "Forests",
      "Sunrises",
      "Sunsets",
      "Flowers",
      "Autumn foliage",
      "National parks",
      "Seascapes",
      "Wildlife",
      "Travel photography"
    ],
    "strengths": [
      "Exceptional color saturation",
      "Outstanding landscape rendering",
      "Rich blues and greens",
      "Beautiful sunrise and sunset colors",
      "Excellent JPEG output",
      "Little editing required",
      "Produces striking images directly from the camera"
    ],
    "avoid": [
      "Portraits",
      "Studio photography",
      "Documentary work",
      "Product photography",
      "High-saturation scenes",
      "Subjects requiring natural skin tones"
    ],
    "tags": ["dramatic", "vibrant", "bold", "energetic", "eye-catching"],
    "bestFor": "Landscapes, Mountains, Forests, Sunrises",
    "lighting": [
      ["Sunrise", 5],
      ["Golden Hour", 5],
      ["Midday Sun", 4],
      ["Overcast", 4],
      ["Blue Hour", 4],
      ["Night", 2]
    ],
    "ratings": [
      ["Landscapes", 5],
      ["Nature", 5],
      ["Travel", 5],
      ["Sunsets", 5],
      ["Wildlife", 4],
      ["Street Photography", 3],
      ["Portraits", 2],
      ["JPEG Ready", 5]
    ],
    "adjustments": "Typical starting points:\nLandscape: 0\nBright Snow: +2/3 EV\nForest: +1/3 EV\nSunset: -1/3 EV\nHigh Contrast: -2/3 EV",
    "notes": "When you want the X-T1 to produce its most vibrant and dramatic color, choose Velvia. It shines in landscapes, nature, and golden-hour photography, where its rich saturation and contrast can create images with remarkable visual impact.",
    "origin": "adapted"
  },
  {
    "id": "ektachrome-100sw",
    "name": "Ektachrome 100SW",
    "collection": "Kodak",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Velvia",
    "dynamicRange": "DR100",
    "whiteBalance": "Daylight",
    "wbShiftRed": 1,
    "wbShiftBlue": -2,
    "highlight": 1,
    "shadow": 2,
    "color": 1,
    "sharpness": 2,
    "noiseReduction": -2,
    "iso": "Auto (200-1600)",
    "exposureCompensation": "-1/3 to -2/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 18-55mm", "XF 35mm f/1.4", "Wide-angle landscape lenses"],
    "adjustments": "This recipe rewards slight underexposure.\nSunny day: -2/3 EV\nGeneral landscapes: -1/3 EV\nForest: 0 EV\nSnow: +2/3 EV\nProtecting highlights helps preserve the clean slide-film appearance.",
    "notes": "This recipe comes alive under bright natural light. Pair it with dramatic skies, sweeping landscapes, and clean mountain air, then expose slightly to the left to preserve highlights. The result is a JPEG that captures much of the vibrant, slide-film character that made Kodak Ektachrome 100SW a favorite among landscape photographers.",
    "tagline": "A vibrant slide-film recipe inspired by Kodak's highly saturated Ektachrome 100SW, known for its brilliant blues, punchy reds, and crisp contrast.",
    "bestFor": "Mountains, National Parks, Lakes, Waterfalls",
    "tags": ["adventurous", "bright", "crisp", "bold", "scenic"],
    "palette": [
      "Deep blue skies",
      "Rich greens",
      "Warm earth tones",
      "Vibrant reds",
      "Clean whites",
      "Bright yellows"
    ],
    "contrast": ["High", "Strong shadows", "Bright highlights", "Excellent separation"],
    "goodFor": [
      "Mountains",
      "National Parks",
      "Lakes",
      "Waterfalls",
      "Forests",
      "Autumn color",
      "Coastal photography",
      "Travel",
      "Desert landscapes",
      "Scenic overlooks"
    ],
    "lighting": [
      ["Sunrise", 5],
      ["Golden Hour", 5],
      ["Midday", 5],
      ["Overcast", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "strengths": [
      "Rich but believable saturation",
      "Excellent landscape contrast",
      "Beautiful skies",
      "Strong cloud definition",
      "Outstanding JPEGs directly from camera",
      "Very little editing required"
    ],
    "avoid": ["Portraits", "Weddings", "Indoor photography", "Skin tones", "Documentary work"],
    "avoidNote": "The increased contrast and saturation can make people appear overly colorful.",
    "compare": {
      "intro": "Compared to straight Velvia, this recipe produces:",
      "points": [
        "Slightly warmer colors",
        "Better blue separation",
        "Richer earth tones",
        "More realistic foliage",
        "Slightly less aggressive saturation"
      ],
      "outro": "The result is a photograph that closely resembles Kodak's famous saturated slide film while still retaining the unmistakable character of the X-T1 sensor."
    },
    "ratings": [
      ["Landscapes", 5],
      ["Travel", 5],
      ["Mountains", 5],
      ["Waterfalls", 5],
      ["Forests", 5],
      ["Portraits", 2],
      ["Street", 3],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Released during the 1990s, Kodak Ektachrome 100SW (Saturated Warm) was designed for photographers wanting greater color intensity than standard Ektachrome while remaining slightly more restrained than Velvia. It became popular among:"
      },
      {
        "t": "ul",
        "items": [
          "Landscape photographers",
          "Travel photographers",
          "Outdoor magazines",
          "National parks",
          "Commercial scenic work"
        ]
      },
      {
        "t": "p",
        "x": "The film was especially admired for its vivid blue skies, warm earth tones, and exceptionally clean detail."
      }
    ]
  },
  {
    "id": "kodachrome-64",
    "name": "Kodachrome 64",
    "collection": "Kodak",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 2,
    "wbShiftBlue": -2,
    "highlight": 1,
    "shadow": 1,
    "color": -2,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "-1/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 35mm f/1.4", "XF 23mm f/1.4", "XF 18-55mm"],
    "adjustments": "Kodachrome traditionally rewarded careful exposure.\nGeneral shooting: -1/3 EV\nBright sun: -2/3 EV\nOvercast: 0 EV\nGolden Hour: -1/3 EV\nSnow: +2/3 EV\nSlight underexposure helps maintain the rich contrast associated with Kodachrome.",
    "notes": "Kodachrome 64 isn't about vibrant colors. It's about honest colors. On the X-T1, this recipe shines when photographing ordinary life with intention, producing images that feel like they could have been pulled from the pages of a magazine published decades ago.",
    "tagline": "A timeless recipe inspired by Kodak's legendary Kodachrome 64 slide film, celebrated for rich yet restrained color, crisp detail, and a documentary aesthetic that defined generations of photography.",
    "bestFor": "Street photography, Documentary projects, Travel, Everyday life",
    "tags": ["documentary", "nostalgic", "historic", "authentic", "cinematic"],
    "palette": [
      "Muted but rich colors",
      "Warm reds",
      "Deep blues",
      "Earthy greens",
      "Warm yellows",
      "Slightly subdued saturation"
    ],
    "contrast": ["Moderate to high", "Strong midtone definition", "Crisp shadows", "Excellent highlight control"],
    "goodFor": [
      "Street photography",
      "Documentary projects",
      "Travel",
      "Everyday life",
      "Historic architecture",
      "Rural communities",
      "Classic automobiles",
      "Environmental portraits",
      "Americana",
      "Urban exploration"
    ],
    "lighting": [
      ["Morning", 5],
      ["Golden Hour", 5],
      ["Overcast", 5],
      ["Midday", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "strengths": [
      "Classic documentary color palette",
      "Excellent tonal balance",
      "Beautiful earth tones",
      "Natural reds",
      "Rich blue skies without oversaturation",
      "Outstanding straight-out-of-camera JPEGs",
      "Timeless appearance"
    ],
    "avoid": [
      "Bright tropical scenes",
      "Highly saturated landscapes",
      "Commercial product photography",
      "Modern vibrant color work",
      "Fashion requiring vivid colors"
    ],
    "avoidNote": "Kodachrome's appeal comes from restraint rather than intensity.",
    "compare": {
      "intro": "Compared to standard Classic Chrome, this recipe produces:",
      "points": [
        "Warmer overall rendering",
        "Richer reds",
        "Slightly deeper blues",
        "Stronger contrast",
        "More pronounced earth tones",
        "A distinctly vintage documentary feel"
      ],
      "outro": "Rather than emphasizing vivid color, the recipe focuses on faithful storytelling through balanced tones and subtle warmth."
    },
    "howto": {
      "intro": "For the strongest Kodachrome aesthetic:",
      "points": [
        "Photograph everyday life rather than seeking dramatic subjects.",
        "Look for warm directional light.",
        "Include weathered textures, brick, chrome, painted signs, and older architecture.",
        "Slightly underexpose to preserve highlights.",
        "Let muted colors tell the story."
      ],
      "outro": "Kodachrome's enduring appeal was never about spectacle. It was about making ordinary moments feel historically significant."
    },
    "ratings": [
      ["Street Photography", 5],
      ["Documentary", 5],
      ["Travel", 5],
      ["Environmental Portraits", 5],
      ["Historic Architecture", 5],
      ["Landscapes", 4],
      ["Family Photography", 4],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Introduced in 1974, Kodachrome 64 became one of the most iconic color slide films ever produced. Unlike conventional color films, Kodachrome used a highly specialized development process that produced exceptionally stable dyes, fine grain, and remarkable archival longevity."
      },
      {
        "t": "p",
        "x": "It became the preferred film of:"
      },
      {
        "t": "ul",
        "items": [
          "National Geographic photographers",
          "Photojournalists",
          "Documentary photographers",
          "Travel photographers",
          "Street photographers",
          "Family historians"
        ]
      },
      {
        "t": "p",
        "x": "For decades, Kodachrome documented everything from world events to everyday life before production ended in 2009."
      }
    ]
  },
  {
    "id": "kodachrome-ii",
    "name": "Kodachrome II",
    "collection": "Kodak",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "dynamicRange": "DR100",
    "whiteBalance": "Daylight",
    "wbShiftRed": 3,
    "wbShiftBlue": -2,
    "highlight": 1,
    "shadow": 1,
    "color": -1,
    "sharpness": 2,
    "noiseReduction": -2,
    "iso": "Auto (200-1600)",
    "exposureCompensation": "-1/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 23mm f/1.4", "XF 35mm f/1.4", "XF 18-55mm"],
    "adjustments": "For the classic Kodachrome II look:\nGeneral Outdoor: -1/3 EV\nBright Sun: -2/3 EV\nOvercast: 0 EV\nGolden Hour: -1/3 EV\nSnow: +2/3 EV\nSlight underexposure helps preserve highlight detail and enhances the film's characteristic richness.",
    "notes": "Kodachrome II is best thought of as the warmer, gentler predecessor to Kodachrome 64. On the X-T1, it excels in scenes filled with history, texture, and quiet moments, creating JPEGs that feel like rediscovered slides from a family projector carousel.",
    "tagline": "A recipe inspired by the legendary Kodachrome II, recreating the warm, richly detailed look that defined color photography throughout the late 1960s and early 1970s.",
    "bestFor": "Historic architecture, Classic automobiles, Street photography, Documentary work",
    "tags": ["nostalgic", "historic", "warm", "documentary", "timeless"],
    "palette": [
      "Warm reds",
      "Rich yellows",
      "Muted blues",
      "Olive greens",
      "Cream-colored highlights",
      "Earthy overall palette"
    ],
    "contrast": ["Medium to High", "Crisp midtones", "Defined shadows", "Smooth highlights"],
    "goodFor": [
      "Historic architecture",
      "Classic automobiles",
      "Street photography",
      "Documentary work",
      "Americana",
      "Travel",
      "Railroads",
      "Rural communities",
      "Family photography",
      "Museums"
    ],
    "lighting": [
      ["Morning", 5],
      ["Golden Hour", 5],
      ["Overcast", 4],
      ["Midday", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "strengths": [
      "Warm vintage color palette",
      "Beautiful earth tones",
      "Excellent detail",
      "Pleasing skin tones",
      "Rich reds without oversaturation",
      "Outstanding documentary look",
      "Strong straight-out-of-camera JPEGs"
    ],
    "avoid": [
      "Highly saturated landscapes",
      "Modern commercial photography",
      "Neon lighting",
      "Bright tropical scenes",
      "Product photography requiring accurate color"
    ],
    "avoidNote": "Kodachrome II favors realism and warmth over vivid color.",
    "compare": {
      "intro": "Compared to Kodachrome 64, this recipe produces:",
      "points": [
        "Warmer overall color",
        "Softer contrast",
        "Slightly brighter yellows",
        "Gentler blues",
        "More subdued saturation",
        "A distinctly early-1960s to early-1970s appearance"
      ],
      "outro": "It captures the feeling of family slide shows, magazine travel features, and documentary photography from the era before Kodachrome 64 became dominant."
    },
    "howto": {
      "intro": "To maximize the Kodachrome II aesthetic:",
      "points": [
        "Photograph in warm natural light.",
        "Include weathered buildings, vintage vehicles, brick, wood, and natural textures.",
        "Allow warm colors to dominate the frame.",
        "Slightly underexpose to retain rich highlights.",
        "Focus on storytelling rather than dramatic color."
      ],
      "outro": "The recipe rewards scenes that feel authentic and lived-in."
    },
    "ratings": [
      ["Street Photography", 5],
      ["Documentary", 5],
      ["Travel", 5],
      ["Historic Architecture", 5],
      ["Family Photography", 5],
      ["Portraits", 4],
      ["Landscapes", 4],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Released in 1961, Kodachrome II replaced the original Kodachrome and became one of Kodak's most celebrated color reversal films. With an ISO of 25, it offered dramatically finer grain, improved sharpness, and richer color than its predecessor."
      },
      {
        "t": "p",
        "x": "Before Kodachrome 64 became the standard, Kodachrome II documented an era that included:"
      },
      {
        "t": "ul",
        "items": [
          "The Apollo missions",
          "Civil Rights Movement",
          "Vietnam War",
          "National Geographic expeditions",
          "Family vacations",
          "American roadside culture"
        ]
      },
      {
        "t": "p",
        "x": "Its color palette was slightly warmer and softer than later Kodachrome films, giving photographs a distinctly nostalgic appearance."
      }
    ]
  },
  {
    "id": "kodacolor",
    "name": "Kodacolor",
    "collection": "Kodak",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 2,
    "wbShiftBlue": -3,
    "highlight": -1,
    "shadow": -1,
    "color": -1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "+1/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 35mm f/1.4", "XF 18-55mm", "XF 23mm f/1.4"],
    "adjustments": "Kodacolor responds well to slight overexposure.\nEveryday Photography: +1/3 EV\nPortraits: +2/3 EV\nBright Sun: 0 EV\nOvercast: +1/3 EV\nIndoor Window Light: +2/3 EV\nSlight overexposure enhances the soft highlights and warm tonal character associated with color negative film.",
    "notes": "Kodacolor is less about creating dramatic images and more about preserving moments. On the X-T1, this recipe excels at producing warm, natural photographs that feel like they belong in a family photo album, complete with the gentle colors and soft contrast that made classic Kodak prints so memorable.",
    "tagline": "A recipe inspired by Kodak's classic Kodacolor negative film, producing warm, natural colors with soft contrast and the unmistakable look of family photographs from the 1960s through the 1980s.",
    "bestFor": "Family photography, Portraits, Children, Travel",
    "tags": ["familiar", "warm", "nostalgic", "relaxed", "everyday"],
    "palette": [
      "Warm overall balance",
      "Soft reds",
      "Gentle blues",
      "Muted greens",
      "Creamy whites",
      "Natural skin tones"
    ],
    "contrast": ["Low to Medium", "Soft highlights", "Open shadows", "Smooth tonal transitions"],
    "goodFor": [
      "Family photography",
      "Portraits",
      "Children",
      "Travel",
      "Street photography",
      "Parks",
      "Backyard gatherings",
      "Small-town life",
      "Everyday moments",
      "Documentary projects"
    ],
    "lighting": [
      ["Golden Hour", 5],
      ["Morning", 5],
      ["Overcast", 5],
      ["Window Light", 5],
      ["Midday", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "strengths": [
      "Beautiful skin tones",
      "Warm, inviting color palette",
      "Excellent exposure latitude",
      "Soft highlight rendering",
      "Comfortable, familiar aesthetic",
      "Excellent straight-out-of-camera JPEGs",
      "Versatile across many subjects"
    ],
    "avoid": [
      "Highly saturated landscapes",
      "Dramatic sunsets",
      "Commercial product photography",
      "Fine-art color work",
      "Subjects requiring bold contrast"
    ],
    "avoidNote": "Photographers seeking more vibrant color should consider recipes based on Velvia.",
    "compare": {
      "intro": "Compared to standard Provia, this recipe produces:",
      "points": [
        "Softer contrast",
        "Warmer white balance",
        "Reduced saturation",
        "More forgiving highlights",
        "Natural skin tones",
        "A distinctly printed-photo appearance"
      ],
      "outro": "Rather than reproducing the punch of slide film, it recreates the softer look of photographs developed from consumer color negatives."
    },
    "howto": {
      "intro": "To maximize the Kodacolor aesthetic:",
      "points": [
        "Slightly overexpose whenever possible.",
        "Photograph family, friends, and everyday life.",
        "Embrace warm afternoon light.",
        "Include ordinary scenes with personal meaning.",
        "Allow natural colors to remain understated."
      ],
      "outro": "Kodacolor's charm comes from preserving memories, not exaggerating them."
    },
    "ratings": [
      ["Family Photography", 5],
      ["Portraits", 5],
      ["Everyday Life", 5],
      ["Travel", 5],
      ["Documentary", 4],
      ["Street Photography", 4],
      ["Landscapes", 3],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Kodacolor was Kodak's first successful color negative film for consumers, introduced in 1942 and refined through multiple generations over the following decades. Unlike Kodachrome slide film, Kodacolor produced color negatives that were intended to be printed onto photographic paper."
      },
      {
        "t": "p",
        "x": "For millions of families, Kodacolor became the film that documented birthdays, vacations, holidays, graduations, weddings, and everyday life. Its warm palette, forgiving exposure latitude, and natural rendering helped define the visual memory of several generations."
      },
      {
        "t": "p",
        "x": "Rather than dramatic saturation, Kodacolor emphasized lifelike color and pleasing skin tones."
      }
    ]
  },
  {
    "id": "kodak-color-plus",
    "name": "Kodak Color Plus",
    "collection": "Kodak",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 2,
    "wbShiftBlue": -3,
    "highlight": -1,
    "shadow": -1,
    "color": -1,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "+1/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 23mm f/1.4", "XF 35mm f/1.4", "XF 18-55mm"],
    "adjustments": "Like the original film, this recipe responds well to slight overexposure.\nEveryday Photography: +1/3 EV\nPortraits: +2/3 EV\nBright Sun: 0 EV\nOvercast: +1/3 EV\nIndoor Window Light: +2/3 EV\nAllowing a little extra light helps create the soft highlights and warm color palette associated with ColorPlus.",
    "notes": "Kodak ColorPlus 200 is about preserving ordinary moments with warmth and authenticity. On the X-T1, this recipe delivers the comforting look of consumer film: soft contrast, inviting colors, and photographs that feel like they came straight from a freshly opened envelope of 4×6 prints.",
    "tagline": "A recipe inspired by Kodak ColorPlus 200, producing warm colors, soft contrast, and the nostalgic character of affordable consumer film.",
    "bestFor": "Street photography, Travel, Family gatherings, Portraits",
    "tags": ["casual", "warm", "relaxed", "nostalgic", "everyday"],
    "palette": [
      "Warm overall rendering",
      "Soft yellows",
      "Gentle reds",
      "Muted blues",
      "Slightly subdued greens",
      "Creamy highlights"
    ],
    "contrast": ["Low to Medium", "Soft shadows", "Gentle highlight roll-off", "Wide tonal transitions"],
    "goodFor": [
      "Street photography",
      "Travel",
      "Family gatherings",
      "Portraits",
      "Urban exploration",
      "Cafés",
      "Parks",
      "Markets",
      "Road trips",
      "Everyday life"
    ],
    "lighting": [
      ["Golden Hour", 5],
      ["Morning", 5],
      ["Overcast", 5],
      ["Window Light", 5],
      ["Midday", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "strengths": [
      "Warm, inviting colors",
      "Excellent skin tones",
      "Forgiving exposure",
      "Pleasant highlight roll-off",
      "Natural-looking JPEGs",
      "Versatile for everyday photography",
      "Captures the feel of consumer film"
    ],
    "avoid": [
      "Highly saturated landscapes",
      "Commercial product photography",
      "Fine-art color work",
      "Dramatic sunsets",
      "Subjects requiring maximum sharpness and contrast"
    ],
    "avoidNote": "ColorPlus favors atmosphere and familiarity over technical precision.",
    "compare": {
      "intro": "Compared to standard Provia, this recipe produces:",
      "points": [
        "Warmer color balance",
        "Softer contrast",
        "Reduced saturation",
        "Creamier highlights",
        "More relaxed tonal rendering",
        "A classic consumer-film appearance"
      ],
      "outro": "The result closely resembles the photographs found in family albums and vacation prints from the 1990s and early 2000s."
    },
    "howto": {
      "intro": "To get the most authentic ColorPlus look:",
      "points": [
        "Slightly overexpose your images.",
        "Photograph ordinary moments rather than dramatic scenes.",
        "Work in natural light whenever possible.",
        "Let warm afternoon sunlight fill the frame.",
        "Embrace imperfections and candid moments."
      ],
      "outro": "ColorPlus is at its best when documenting life as it happens."
    },
    "ratings": [
      ["Everyday Photography", 5],
      ["Family Photography", 5],
      ["Travel", 5],
      ["Street Photography", 5],
      ["Portraits", 4],
      ["Documentary", 4],
      ["Landscapes", 3],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Kodak ColorPlus 200 is one of Kodak's longest-running consumer color negative films. Designed to be inexpensive and easy to use, it became a favorite among beginners, travelers, students, and photographers looking for the unmistakable charm of everyday film photography."
      },
      {
        "t": "p",
        "x": "ColorPlus is known for its warm color balance, moderate saturation, forgiving exposure latitude, and subtle grain. It isn't intended to produce perfect color accuracy. Instead, it delivers photographs with personality, warmth, and a distinctly analog feel."
      },
      {
        "t": "p",
        "x": "Even today, ColorPlus 200 remains one of the most accessible entry points into film photography."
      }
    ]
  },
  {
    "id": "kodak-gold-200",
    "name": "Kodak Gold 200",
    "collection": "Kodak",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 3,
    "wbShiftBlue": -4,
    "highlight": -1,
    "shadow": -1,
    "color": 1,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "+1/3 to +2/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 23mm f/1.4", "XF 35mm f/1.4", "XF 18-55mm"],
    "adjustments": "Kodak Gold responds best to slight overexposure.\nGeneral Outdoor: +1/3 EV\nPortraits: +2/3 EV\nBright Sun: 0 EV\nOvercast: +1/3 EV\nBacklit Subjects: +2/3 EV\nA little extra exposure helps create the glowing highlights and creamy tonal transitions that make Kodak Gold instantly recognizable.",
    "notes": "Kodak Gold 200 shines in sunshine. Pair this recipe with warm daylight, slight overexposure, and candid moments to recreate the unmistakable look of classic 1990s family photographs straight from your X-T1.",
    "tagline": "A recipe inspired by Kodak Gold 200, capturing the warm colors, sunny highlights, and unmistakable nostalgia of one of Kodak's most beloved consumer films.",
    "bestFor": "Family photography, Children, Parks, Beaches",
    "tags": ["cheerful", "warm", "nostalgic", "relaxed", "sunny"],
    "palette": [
      "Warm golden highlights",
      "Rich yellows",
      "Pleasant reds",
      "Slightly muted blues",
      "Fresh greens",
      "Cream-colored whites"
    ],
    "contrast": ["Low to Medium", "Soft shadows", "Gentle highlight roll-off", "Smooth tonal transitions"],
    "goodFor": [
      "Family photography",
      "Children",
      "Parks",
      "Beaches",
      "Road trips",
      "Classic cars",
      "Summer vacations",
      "Picnics",
      "Everyday street photography",
      "Outdoor portraits"
    ],
    "lighting": [
      ["Golden Hour", 5],
      ["Morning", 5],
      ["Midday Sun", 5],
      ["Overcast", 4],
      ["Window Light", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "strengths": [
      "Warm, inviting color palette",
      "Classic Kodak look",
      "Excellent skin tones",
      "Bright but natural colors",
      "Soft highlight rendering",
      "Beautiful outdoor JPEGs",
      "Minimal post-processing required"
    ],
    "avoid": [
      "Dramatic landscapes",
      "Product photography",
      "Studio photography",
      "Cool-toned scenes",
      "High-contrast architectural photography"
    ],
    "avoidNote": "Kodak Gold is designed to feel warm and approachable rather than technically neutral.",
    "compare": {
      "intro": "Compared to standard Provia, this recipe produces:",
      "points": [
        "Warmer white balance",
        "Richer yellows",
        "Slightly increased saturation",
        "Softer shadows",
        "Creamier highlights",
        "A distinctly nostalgic consumer-film aesthetic"
      ],
      "outro": "Unlike Kodak ColorPlus 200 Recipe, Kodak Gold is brighter, warmer, and more colorful while still maintaining the forgiving exposure characteristics of color negative film."
    },
    "howto": {
      "intro": "For the most authentic Kodak Gold look:",
      "points": [
        "Shoot in bright natural daylight.",
        "Slightly overexpose your images.",
        "Photograph everyday moments rather than staged scenes.",
        "Include warm sunlight whenever possible.",
        "Let the colors remain natural rather than heavily edited."
      ],
      "outro": "Kodak Gold is at its best when documenting ordinary life with warmth and optimism."
    },
    "ratings": [
      ["Family Photography", 5],
      ["Outdoor Portraits", 5],
      ["Travel", 5],
      ["Street Photography", 5],
      ["Summer Landscapes", 4],
      ["Documentary", 4],
      ["Studio", 2],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Introduced in the late 1980s, Kodak Gold 200 quickly became one of the world's most recognizable color negative films. Affordable, forgiving, and optimized for daylight photography, it was found in millions of family cameras throughout the 1990s and early 2000s."
      },
      {
        "t": "p",
        "x": "Kodak Gold became synonymous with:"
      },
      {
        "t": "ul",
        "items": [
          "Summer vacations",
          "Family reunions",
          "School events",
          "Road trips",
          "Backyard barbecues",
          "Everyday life"
        ]
      },
      {
        "t": "p",
        "x": "Its signature look combines warm golden tones, vibrant yet natural colors, and soft contrast that instantly evokes printed photographs from a family photo album."
      }
    ]
  },
  {
    "id": "kodak-platinum",
    "name": "Kodak Platinum",
    "collection": "Kodak",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 1,
    "wbShiftBlue": -2,
    "highlight": -1,
    "shadow": 0,
    "color": 0,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "+1/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 23mm f/1.4", "XF 35mm f/1.4", "XF 18-55mm"],
    "adjustments": "A slight overexposure helps reproduce the smooth highlight rendering typical of consumer color negative film.\nGeneral Outdoor: +1/3 EV\nPortraits: +2/3 EV\nBright Sun: 0 EV\nOvercast: +1/3 EV\nWindow Light: +1/3 EV",
    "notes": "[!note] Historical note: Kodak Platinum was marketed differently across regions and retailers, and its exact emulsion varied over time. This recipe captures the widely recognized look associated with Kodak Platinum: clean color, moderate warmth, and smooth, consumer-friendly rendering on the Fujifilm X-T1.",
    "tagline": "A recipe inspired by Kodak Platinum 200, delivering clean color, gentle warmth, and the polished look of late-era consumer color negative film.",
    "bestFor": "Family photography, Portraits, Street photography, Travel",
    "tags": ["clean", "familiar", "natural", "relaxed", "everyday"],
    "palette": [
      "Neutral warmth",
      "Accurate skin tones",
      "Gentle blues",
      "Natural greens",
      "Soft yellows",
      "Clean whites"
    ],
    "contrast": ["Medium", "Smooth highlight roll-off", "Moderate shadow depth", "Balanced tonal separation"],
    "goodFor": [
      "Family photography",
      "Portraits",
      "Street photography",
      "Travel",
      "Parks",
      "Small towns",
      "Everyday life",
      "Pets",
      "Outdoor gatherings",
      "General photography"
    ],
    "lighting": [
      ["Morning", 5],
      ["Golden Hour", 5],
      ["Overcast", 5],
      ["Midday Sun", 4],
      ["Window Light", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "strengths": [
      "Neutral, dependable color",
      "Pleasing skin tones",
      "Forgiving exposure",
      "Good detail retention",
      "Balanced saturation",
      "Excellent all-purpose JPEGs",
      "Works well in varied lighting"
    ],
    "avoid": [
      "Dramatic landscapes",
      "Highly saturated scenes",
      "Fine-art color work",
      "Neon lighting",
      "Subjects requiring bold contrast"
    ],
    "avoidNote": "If stronger color is desired, choose Kodak Gold 200 Recipe or a Velvia-based recipe.",
    "compare": {
      "intro": "Compared to standard Provia, this recipe produces:",
      "points": [
        "Slightly warmer white balance",
        "Softer highlights",
        "More forgiving contrast",
        "Natural saturation",
        "Pleasant skin tones",
        "A refined consumer-film appearance"
      ],
      "outro": "Compared with Kodak Gold 200 Recipe, Platinum is less saturated and more neutral, while retaining the warmth associated with Kodak color negative films."
    },
    "howto": {
      "intro": "To capture the Kodak Platinum look:",
      "points": [
        "Work primarily in natural daylight.",
        "Slightly overexpose your images.",
        "Focus on candid moments.",
        "Let warm light enhance the scene naturally.",
        "Avoid heavy editing after capture."
      ],
      "outro": "The recipe emphasizes realism and consistency over dramatic color."
    },
    "ratings": [
      ["Family Photography", 5],
      ["Portraits", 5],
      ["Travel", 5],
      ["Street Photography", 4],
      ["Documentary", 4],
      ["Landscapes", 4],
      ["Studio", 3],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Kodak Platinum 200 was a consumer color negative film marketed primarily through warehouse retailers such as Costco during the late film era. While less famous than Kodak Gold or Portra, it earned a reputation for dependable color, fine grain, and balanced contrast at an affordable price."
      },
      {
        "t": "p",
        "x": "Its character sits comfortably between the warmth of Kodak Gold 200 and the neutrality of Kodak Portra 400, making it well suited for everyday photography."
      }
    ]
  },
  {
    "id": "kodak-portra-160",
    "name": "Kodak Portra 160",
    "collection": "Kodak",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Pro Neg Std",
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 2,
    "wbShiftBlue": -3,
    "highlight": -2,
    "shadow": -1,
    "color": -2,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (200-1600)",
    "exposureCompensation": "+2/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 35mm f/1.4", "XF 56mm f/1.2", "XF 18-55mm"],
    "adjustments": "Like the original film, this recipe rewards slight overexposure.\nPortraits: +2/3 EV\nWeddings: +2/3 EV\nWindow Light: +2/3 EV\nOvercast: +1/3 EV\nBright Sun: +1/3 EV\nAllowing a little more light creates the creamy highlight roll-off and luminous skin tones that characterize Portra 160.",
    "notes": "Kodak Portra 160 rewards patience and beautiful light. On the X-T1, this recipe produces soft, luminous JPEGs with refined color and exceptionally natural skin tones, making it one of the closest digital approximations of professional portrait film available without post-processing.",
    "tagline": "A recipe inspired by Kodak Portra 160, delivering clean skin tones, soft contrast, and the refined color palette that has made it a favorite among portrait and wedding photographers.",
    "bestFor": "Portraits, Weddings, Couples, Family photography",
    "tags": ["elegant", "refined", "soft", "professional", "timeless"],
    "palette": [
      "Warm but neutral skin tones",
      "Soft pastel blues",
      "Gentle greens",
      "Cream-colored highlights",
      "Natural reds",
      "Muted earth tones"
    ],
    "contrast": [
      "Low",
      "Smooth highlight roll-off",
      "Open shadows",
      "Gentle tonal transitions",
      "Wide dynamic appearance"
    ],
    "goodFor": [
      "Portraits",
      "Weddings",
      "Couples",
      "Family photography",
      "Lifestyle sessions",
      "Editorial work",
      "Fine-art portraiture",
      "Children's photography",
      "Outdoor portraits",
      "Natural light photography"
    ],
    "lighting": [
      ["Window Light", 5],
      ["Overcast", 5],
      ["Golden Hour", 5],
      ["Morning", 5],
      ["Midday Sun", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "strengths": [
      "Outstanding skin tone reproduction",
      "Extremely smooth highlights",
      "Gentle contrast",
      "Natural color balance",
      "Excellent tonal latitude",
      "Professional-looking JPEGs",
      "Beautiful in soft natural light"
    ],
    "avoid": [
      "Highly saturated landscapes",
      "Dramatic sunsets",
      "Commercial product photography",
      "Neon city scenes",
      "High-contrast architecture"
    ],
    "avoidNote": "This recipe is intentionally understated and prioritizes realism over visual impact.",
    "compare": {
      "intro": "Compared to standard Pro Neg Std, this recipe produces:",
      "points": [
        "Softer overall contrast",
        "Lower color saturation",
        "Warmer white balance",
        "Creamier highlights",
        "More delicate tonal transitions",
        "A distinctly premium color-negative appearance"
      ],
      "outro": "Compared to Kodak Portra 400 Recipe, Portra 160 appears slightly cleaner, finer, and more restrained, with less warmth and even smoother color gradation."
    },
    "howto": {
      "intro": "For the most authentic Portra 160 aesthetic:",
      "points": [
        "Photograph in soft daylight whenever possible.",
        "Slightly overexpose the scene.",
        "Keep compositions clean and uncluttered.",
        "Allow neutral colors to dominate.",
        "Avoid heavy contrast in post-processing."
      ],
      "outro": "Portra 160 excels at quiet, intimate images where expression and light take center stage."
    },
    "ratings": [
      ["Portraits", 5],
      ["Weddings", 5],
      ["Lifestyle", 5],
      ["Editorial", 5],
      ["Family Photography", 5],
      ["Travel", 4],
      ["Landscapes", 3],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Kodak Portra 160 is a professional ISO 160 color negative film engineered for exceptional color accuracy, smooth tonal transitions, and extremely fine grain. As the slowest member of the modern Portra family, it offers outstanding sharpness while maintaining the signature warmth and exposure latitude that define Kodak's professional portrait films. Unlike Kodak Gold 200, which emphasizes nostalgic warmth, or Kodak Portra 400, which offers greater flexibility in changing light, Portra 160 focuses on subtlety. Colors remain restrained, highlights roll off gently, and skin tones appear remarkably lifelike."
      },
      {
        "t": "p",
        "x": "It is widely used for:"
      },
      {
        "t": "ul",
        "items": [
          "Portrait photography",
          "Weddings",
          "Editorial work",
          "Fashion",
          "Fine-art portraiture",
          "Lifestyle photography"
        ]
      }
    ]
  },
  {
    "id": "kodak-portra-400",
    "name": "Kodak Portra 400",
    "collection": "Kodak",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Pro Neg Std",
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 2,
    "wbShiftBlue": -4,
    "highlight": -1,
    "shadow": -1,
    "color": -1,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "+1/3 to +2/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 35mm f/1.4", "XF 56mm f/1.2", "XF 18-55mm"],
    "adjustments": "Like the original film, this recipe benefits from slight overexposure.\nPortraits: +2/3 EV\nGeneral outdoor photography: +1/3 EV\nBright midday sun: 0 EV\nBacklit portraits: +2/3 EV\nSnow: +1 EV\nSlight overexposure enhances the creamy highlights and soft tonal transitions that define the Portra look.",
    "notes": "For the most authentic Portra 400 look on the X-T1, expose slightly brighter than the meter suggests and let the warm tones and gentle contrast do the work. This recipe excels at preserving natural skin tones and quiet moments, producing images that feel relaxed, timeless, and effortlessly photographic.",
    "tagline": "A soft, warm, and forgiving recipe inspired by Kodak's legendary Portra 400 color negative film, prized for natural skin tones, broad dynamic range, and subtle color reproduction.",
    "bestFor": "Portraits, Weddings, Family photography, Lifestyle photography",
    "tags": ["warm", "relaxed", "organic", "elegant", "timeless"],
    "palette": [
      "Warm skin tones",
      "Muted blues",
      "Soft greens",
      "Creamy whites",
      "Gentle reds",
      "Warm earth tones"
    ],
    "contrast": ["Low", "Soft highlight roll-off", "Open shadows", "Wide tonal range", "Smooth transitions"],
    "goodFor": [
      "Portraits",
      "Weddings",
      "Family photography",
      "Lifestyle photography",
      "Street photography",
      "Children",
      "Travel",
      "Everyday moments",
      "Documentary work",
      "Environmental portraits"
    ],
    "lighting": [
      ["Golden Hour", 5],
      ["Overcast", 5],
      ["Window Light", 5],
      ["Morning", 5],
      ["Midday", 4],
      ["Blue Hour", 3],
      ["Night", 3]
    ],
    "strengths": [
      "Beautiful skin tones",
      "Gentle color palette",
      "Soft highlight rendering",
      "Excellent dynamic range",
      "Pleasing warm color balance",
      "Attractive JPEGs with minimal editing",
      "Handles mixed lighting well"
    ],
    "avoid": [
      "Highly saturated landscapes",
      "Autumn foliage",
      "Brilliant sunsets",
      "Product photography requiring accurate color",
      "Subjects that benefit from bold contrast"
    ],
    "avoidNote": "When maximum color intensity is desired, recipes based on Velvia generally produce stronger results.",
    "compare": {
      "intro": "Compared to standard Pro Neg Std, this recipe produces:",
      "points": [
        "Warmer white balance",
        "Softer contrast",
        "Lower saturation",
        "Creamier highlights",
        "More subdued blues",
        "Richer skin tones"
      ],
      "outro": "The overall rendering closely resembles the relaxed, understated character that has made Portra 400 a favorite among portrait photographers for decades."
    },
    "howto": {
      "intro": "To maximize the Portra aesthetic:",
      "points": [
        "Slightly overexpose your images.",
        "Photograph during soft natural light whenever possible.",
        "Avoid harsh midday shadows.",
        "Allow skin tones to remain warm rather than correcting every color cast.",
        "Focus on storytelling over dramatic color."
      ],
      "outro": "This recipe rewards subtlety rather than spectacle."
    },
    "ratings": [
      ["Portraits", 5],
      ["Weddings", 5],
      ["Lifestyle", 5],
      ["Family Photography", 5],
      ["Street Photography", 4],
      ["Travel", 4],
      ["Landscapes", 3],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Kodak Portra 400 is one of the most recognizable color negative films ever produced. Introduced as part of Kodak's professional Portra family, it quickly became the preferred film for portrait, wedding, editorial, and lifestyle photographers. Its popularity comes from its ability to render flattering skin tones while maintaining smooth highlights and gentle contrast. The film also has exceptional exposure latitude, allowing photographers to intentionally overexpose by one or even two stops without losing its signature look."
      },
      {
        "t": "p",
        "x": "Today, Portra 400 remains one of the most widely used professional color films in the world."
      }
    ]
  },
  {
    "id": "astia-portrait",
    "name": "Astia Portrait",
    "collection": "Fujifilm",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Astia",
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 1,
    "wbShiftBlue": -2,
    "highlight": -1,
    "shadow": -1,
    "color": -1,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (200–3200)",
    "exposureCompensation": "+1/3 to +2/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 35mm f/1.4", "XF 56mm f/1.2", "XF 18-55mm"],
    "adjustments": "Slight overexposure enhances the creamy highlights and flattering skin tones associated with Astia.\nPortraits: +2/3 EV\nGolden Hour: +1/3 EV\nWindow Light: +2/3 EV\nOvercast: +1/3 EV\nBright Sun: 0 EV",
    "notes": "Astia Portrait is one of the most forgiving portrait recipes for the X-T1. Pair it with soft daylight and expose just a touch brighter than the meter suggests to produce smooth skin tones, gentle contrast, and portraits that feel polished straight out of the camera.",
    "tagline": "A portrait recipe built around Astia's naturally soft color palette, producing smooth skin tones, gentle contrast, and elegant JPEGs directly from the X-T1.",
    "bestFor": "Portraits, Couples, Children, Weddings",
    "tags": ["elegant", "gentle", "romantic", "natural", "timeless"],
    "palette": [
      "Warm skin tones",
      "Soft reds",
      "Gentle blues",
      "Natural greens",
      "Creamy highlights",
      "Pleasant earth tones"
    ],
    "contrast": ["Low", "Smooth tonal transitions", "Soft highlight roll-off", "Open shadows"],
    "goodFor": [
      "Portraits",
      "Couples",
      "Children",
      "Weddings",
      "Lifestyle photography",
      "Family photography",
      "Environmental portraits",
      "Outdoor sessions",
      "Window-light portraits",
      "Pets"
    ],
    "lighting": [
      ["Window Light", 5],
      ["Overcast", 5],
      ["Golden Hour", 5],
      ["Morning", 5],
      ["Midday Shade", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "strengths": [
      "Beautiful skin tones",
      "Soft highlight rendering",
      "Gentle color palette",
      "Excellent JPEG quality",
      "Handles mixed lighting gracefully",
      "Minimal editing required",
      "Pleasant color transitions"
    ],
    "avoid": [
      "Highly saturated landscapes",
      "Dramatic sunsets",
      "Product photography",
      "Architecture",
      "High-contrast scenes",
      "Bold documentary work"
    ],
    "avoidNote": "If stronger contrast is desired, consider Pro Neg Hi or Classic Chrome.",
    "compare": {
      "intro": "Compared to standard Astia, this recipe produces:",
      "points": [
        "Slightly warmer white balance",
        "Softer shadows",
        "Reduced overall contrast",
        "More delicate highlight transitions",
        "Improved skin tone rendering",
        "A polished portrait aesthetic"
      ],
      "outro": "The result is a JPEG that feels refined and natural while retaining the subtle color signature that made Astia a favorite among portrait photographers."
    },
    "howto": {
      "intro": "For the most pleasing results:",
      "points": [
        "Use soft natural light whenever possible.",
        "Place subjects in open shade or near large windows.",
        "Slightly overexpose to preserve luminous skin tones.",
        "Keep backgrounds uncluttered.",
        "Allow natural expressions to become the focal point."
      ],
      "outro": "Astia rewards simplicity and beautiful light."
    },
    "ratings": [
      ["Portraits", 5],
      ["Weddings", 5],
      ["Lifestyle", 5],
      ["Family Photography", 5],
      ["Children", 5],
      ["Street Portraits", 4],
      ["Landscapes", 3],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Astia was designed as Fujifilm's portrait-oriented slide film, offering lower contrast and softer color than Provia while avoiding the intense saturation of Velvia."
      },
      {
        "t": "p",
        "x": "This recipe enhances those characteristics to produce portraits that appear natural, warm, and refined without requiring post-processing."
      },
      {
        "t": "p",
        "x": "It works especially well for photographers who want a finished JPEG directly from the camera."
      }
    ]
  },
  {
    "id": "classic-chrome-documentary",
    "name": "Classic Chrome Documentary",
    "collection": "Fujifilm",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 1,
    "wbShiftBlue": -2,
    "highlight": 1,
    "shadow": 1,
    "color": -2,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (200–3200)",
    "exposureCompensation": "-1/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 23mm f/1.4", "XF 35mm f/1.4", "XF 18-55mm"],
    "adjustments": "Slight underexposure helps preserve highlights and reinforces the subtle contrast characteristic of documentary photography.\nGeneral Shooting: -1/3 EV\nBright Sun: -2/3 EV\nOvercast: 0 EV\nGolden Hour: -1/3 EV\nHigh Contrast: -2/3 EV",
    "notes": "This recipe is at its best when you stop looking for \"perfect\" photographs and start looking for meaningful ones. Keep the camera ready, trust the natural light, and let Classic Chrome Documentary quietly record the world as it is.",
    "tagline": "A documentary-inspired recipe built around Classic Chrome, producing restrained colors, strong storytelling, and the timeless character associated with classic photojournalism.",
    "bestFor": "Street photography, Documentary projects, Everyday life, Urban environments",
    "tags": ["honest", "quiet", "reflective", "timeless", "journalistic"],
    "palette": [
      "Muted reds",
      "Soft blues",
      "Olive greens",
      "Warm earth tones",
      "Controlled saturation",
      "Neutral skin tones"
    ],
    "contrast": [
      "Moderate",
      "Defined shadows",
      "Controlled highlights",
      "Crisp midtones",
      "Balanced tonal separation"
    ],
    "goodFor": [
      "Street photography",
      "Documentary projects",
      "Everyday life",
      "Urban environments",
      "Markets",
      "Public events",
      "Travel",
      "Historic architecture",
      "Environmental portraits",
      "Candid moments"
    ],
    "lighting": [
      ["Overcast", 5],
      ["Morning", 5],
      ["Golden Hour", 5],
      ["Midday", 4],
      ["Blue Hour", 4],
      ["Night Streets", 4]
    ],
    "strengths": [
      "Authentic documentary look",
      "Restrained, believable color",
      "Excellent tonal balance",
      "Strong storytelling aesthetic",
      "Handles changing light well",
      "Excellent straight-out-of-camera JPEGs",
      "Works across a wide variety of subjects"
    ],
    "avoid": [
      "Bright floral photography",
      "Autumn landscapes",
      "Tropical scenery",
      "Commercial product photography",
      "Fashion requiring vivid colors"
    ],
    "avoidNote": "This recipe intentionally avoids dramatic color in favor of realism.",
    "lensNote": "These focal lengths encourage working close to the subject while maintaining a natural perspective.",
    "compare": {
      "intro": "Compared to the default Classic Chrome, this recipe produces:",
      "points": [
        "Lower overall saturation",
        "Slightly warmer neutral tones",
        "Deeper shadows",
        "Better highlight retention",
        "Greater emphasis on earth tones",
        "A more traditional editorial appearance"
      ],
      "outro": "The resulting JPEGs have a quiet confidence that recalls classic magazine spreads and newspaper features."
    },
    "howto": {
      "intro": "To get the most from this recipe:",
      "points": [
        "Photograph genuine, unscripted moments.",
        "Watch for gestures and expressions rather than perfect compositions.",
        "Let natural light shape the scene.",
        "Avoid oversaturating subjects through editing.",
        "Tell stories instead of collecting subjects."
      ],
      "outro": "Documentary photography is most compelling when it feels invisible, allowing viewers to experience the moment rather than the photographer's processing choices."
    },
    "ratings": [
      ["Street Photography", 5],
      ["Documentary", 5],
      ["Travel", 5],
      ["Environmental Portraits", 5],
      ["Urban Exploration", 5],
      ["Architecture", 4],
      ["Landscapes", 4],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "This recipe is inspired by decades of documentary and editorial photography found in newspapers, magazines, and long-form photo essays."
      },
      {
        "t": "p",
        "x": "Rather than emphasizing vibrant colors, it favors believable tones, restrained saturation, and moderate contrast. The result is a photograph that feels observational rather than stylized, allowing the subject and story to take precedence. It is especially effective for photographers who enjoy capturing everyday life without drawing attention to the processing."
      }
    ]
  },
  {
    "id": "fujichrome-slide",
    "name": "Fujichrome Slide",
    "collection": "Fujifilm",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Velvia",
    "dynamicRange": "DR100",
    "whiteBalance": "Daylight",
    "wbShiftRed": 1,
    "wbShiftBlue": -2,
    "highlight": 1,
    "shadow": 2,
    "color": 1,
    "sharpness": 2,
    "noiseReduction": -2,
    "iso": "Auto (200–1600)",
    "exposureCompensation": "-1/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 18-55mm", "XF 10-24mm", "XF 35mm f/1.4"],
    "adjustments": "Like most slide films, this recipe rewards careful exposure and works best when highlights are protected.\nGeneral Landscape: -1/3 EV\nBright Sun: -2/3 EV\nForest: 0 EV\nGolden Hour: -1/3 EV\nSnow: +2/3 EV\nTransparency films have very little tolerance for blown highlights, so exposing slightly below the meter helps preserve detail.",
    "notes": "Fujichrome Slide rewards patience and good light. Slightly underexpose, wait for rich natural color, and let the X-T1's renowned color science recreate the vivid, high-contrast character that made Fujifilm slide films famous around the world.",
    "tagline": "A recipe inspired by classic Fujichrome transparency film, producing vivid color, crisp contrast, and the unmistakable brilliance that made Fujifilm slide film legendary.",
    "bestFor": "Landscapes, Mountains, Lakes, Waterfalls",
    "tags": ["vibrant", "adventurous", "clean", "dramatic", "classic"],
    "palette": [
      "Brilliant blues",
      "Deep greens",
      "Vibrant reds",
      "Warm yellows",
      "Rich earth tones",
      "Crystal-clear whites"
    ],
    "contrast": [
      "High",
      "Crisp shadows",
      "Bright highlights",
      "Strong microcontrast",
      "Excellent tonal separation"
    ],
    "goodFor": [
      "Landscapes",
      "Mountains",
      "Lakes",
      "Waterfalls",
      "Forests",
      "National parks",
      "Coastal photography",
      "Wildlife",
      "Travel",
      "Autumn color"
    ],
    "lighting": [
      ["Sunrise", 5],
      ["Golden Hour", 5],
      ["Morning", 5],
      ["Midday", 5],
      ["Overcast", 4],
      ["Blue Hour", 3],
      ["Night", 2]
    ],
    "strengths": [
      "Rich Fujifilm color palette",
      "Excellent sharpness",
      "Beautiful blues and greens",
      "Strong tonal separation",
      "Outstanding landscape performance",
      "Minimal editing required",
      "Excellent straight-out-of-camera JPEGs"
    ],
    "avoid": [
      "Portraits",
      "Weddings",
      "Indoor photography",
      "Low-contrast scenes",
      "Subjects requiring subtle color"
    ],
    "compare": {
      "intro": "Compared to standard Velvia, this recipe produces:",
      "points": [
        "Slightly warmer color balance",
        "More controlled saturation",
        "Better highlight retention",
        "Richer earth tones",
        "Cleaner whites",
        "A classic Fujichrome transparency appearance"
      ],
      "outro": "It captures the brilliance of Fujifilm slide film while remaining versatile enough for a wide range of outdoor subjects."
    },
    "howto": {
      "intro": "For the most authentic Fujichrome look:",
      "points": [
        "Photograph in clear daylight whenever possible.",
        "Protect highlights with slight underexposure.",
        "Seek scenes with naturally vibrant colors.",
        "Use clean, directional light.",
        "Let the colors carry the image without excessive editing."
      ],
      "outro": "Fujichrome excels when the landscape itself provides the drama."
    },
    "ratings": [
      ["Landscapes", 5],
      ["Travel", 5],
      ["Wildlife", 5],
      ["Mountains", 5],
      ["Forests", 5],
      ["Portraits", 2],
      ["Street Photography", 3],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Before digital photography, Fujichrome was synonymous with high-quality color transparency (slide) film. Known for its remarkable sharpness, rich saturation, and exceptional color fidelity, Fujichrome became a favorite among landscape, travel, wildlife, and editorial photographers."
      },
      {
        "t": "p",
        "x": "Rather than reproducing the look of a single emulsion like Fujichrome Velvia 50 or Fujichrome Provia 100F, this recipe captures the broader character shared by Fujifilm's classic slide films:"
      },
      {
        "t": "ul",
        "items": [
          "Brilliant but believable color",
          "High microcontrast",
          "Exceptional clarity",
          "Rich blues and greens",
          "Clean highlights"
        ]
      },
      {
        "t": "p",
        "x": "The result is a vibrant JPEG that feels unmistakably Fujifilm."
      }
    ]
  },
  {
    "id": "pro-film",
    "name": "Pro Film",
    "collection": "Fujifilm",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 1,
    "wbShiftBlue": -1,
    "highlight": -1,
    "shadow": 0,
    "color": -1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "0 to +1/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 18-55mm", "XF 35mm f/1.4", "XF 23mm f/1.4"],
    "adjustments": "Maintaining a balanced exposure preserves highlight detail while keeping colors clean and accurate.\nGeneral Photography: 0 EV\nPortraits: +1/3 EV\nBright Sun: -1/3 EV\nOvercast: +1/3 EV\nIndoor Natural Light: +1/3 EV",
    "notes": "If you could carry only one JPEG recipe on the Fujifilm X-T1, Pro Film is a strong choice. It delivers natural color, dependable exposure, and a polished look that adapts gracefully to nearly any subject or lighting condition.",
    "tagline": "A clean, neutral recipe inspired by professional color negative film. Designed to produce natural color, excellent tonal balance, and dependable JPEGs across nearly every shooting situation.",
    "bestFor": "Portraits, Corporate photography, Travel, Documentary work",
    "tags": ["professional", "honest", "refined", "versatile", "timeless"],
    "palette": [
      "Natural skin tones",
      "Neutral whites",
      "Balanced greens",
      "Accurate blues",
      "Warm earth tones",
      "Moderate saturation"
    ],
    "contrast": [
      "Medium",
      "Smooth highlight roll-off",
      "Balanced shadows",
      "Excellent midtone detail",
      "Wide tonal latitude"
    ],
    "goodFor": [
      "Portraits",
      "Corporate photography",
      "Travel",
      "Documentary work",
      "Weddings",
      "Family photography",
      "Architecture",
      "Street photography",
      "Editorial assignments",
      "Everyday photography"
    ],
    "lighting": [
      ["Morning", 5],
      ["Overcast", 5],
      ["Golden Hour", 5],
      ["Midday", 5],
      ["Window Light", 5],
      ["Blue Hour", 4],
      ["Night", 3]
    ],
    "strengths": [
      "Extremely versatile",
      "Accurate color reproduction",
      "Natural skin tones",
      "Balanced contrast",
      "Excellent dynamic range",
      "Consistent results",
      "Minimal editing required",
      "Reliable in mixed lighting"
    ],
    "avoid": [
      "Highly stylized photography",
      "Vintage film emulations",
      "Bold landscape colors",
      "Fine-art monochrome work",
      "Retro street photography"
    ],
    "avoidNote": "This recipe is intentionally restrained, favoring realism over artistic exaggeration.",
    "compare": {
      "intro": "Compared to the default Provia, this recipe offers:",
      "points": [
        "Slightly reduced saturation",
        "Softer highlight rendering",
        "More neutral white balance",
        "Better skin tone consistency",
        "Increased flexibility across different lighting conditions"
      ],
      "outro": "The result is a polished JPEG that resembles the dependable rendering of professional color negative film without strongly favoring any single film stock."
    },
    "howto": {
      "intro": "For the best results:",
      "points": [
        "Leave this recipe active as your everyday default.",
        "Trust Auto White Balance for changing conditions.",
        "Expose carefully to preserve highlights.",
        "Compose with storytelling in mind rather than relying on bold color.",
        "Make only minimal adjustments in post-processing, if any."
      ],
      "outro": "This recipe shines through consistency, delivering images that remain natural and timeless regardless of the subject."
    },
    "ratings": [
      ["Everyday Photography", 5],
      ["Portraits", 5],
      ["Travel", 5],
      ["Documentary", 5],
      ["Weddings", 4],
      ["Architecture", 4],
      ["Landscapes", 4],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Not every assignment calls for dramatic colors or vintage aesthetics. Professional photographers often rely on films that faithfully reproduce a scene without drawing attention to the medium itself."
      },
      {
        "t": "p",
        "x": "This recipe embraces that philosophy by emphasizing accurate color, smooth tonal transitions, and controlled contrast. It is designed to be a dependable \"leave-it-on-all-day\" recipe that performs well in portraits, travel, documentary work, and general photography."
      }
    ]
  },
  {
    "id": "provia-negative",
    "name": "Provia Negative",
    "collection": "Fujifilm",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 2,
    "wbShiftBlue": -2,
    "highlight": -2,
    "shadow": -1,
    "color": -2,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "+1/3 to +2/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 18-55mm", "XF 35mm f/1.4", "XF 23mm f/1.4"],
    "adjustments": "A slight overexposure helps recreate the smooth highlight roll-off commonly associated with professional color negative film.\nGeneral Photography: +1/3 EV\nPortraits: +2/3 EV\nBright Sun: 0 EV\nOvercast: +1/3 EV\nIndoor Window Light: +2/3 EV",
    "notes": "Provia Negative is an excellent \"default\" recipe for the X-T1. It softens Provia's slide-film character into a forgiving, color-negative aesthetic that performs beautifully across portraits, travel, and everyday photography without demanding perfect light.",
    "tagline": "A recipe that transforms Provia's clean transparency heritage into a softer, color-negative inspired look with gentle contrast, natural color, and exceptional versatility.",
    "bestFor": "Everyday photography, Family moments, Portraits, Travel",
    "tags": ["calm", "organic", "professional", "modern", "timeless"],
    "palette": [
      "Soft saturation",
      "Warm neutral whites",
      "Gentle greens",
      "Muted blues",
      "Accurate skin tones",
      "Natural earth colors"
    ],
    "contrast": ["Low to medium", "Soft highlights", "Open shadows", "Wide tonal range", "Smooth transitions"],
    "goodFor": [
      "Everyday photography",
      "Family moments",
      "Portraits",
      "Travel",
      "Documentary",
      "Street photography",
      "Lifestyle photography",
      "Nature walks",
      "Environmental portraits",
      "Small events"
    ],
    "lighting": [
      ["Overcast", 5],
      ["Morning", 5],
      ["Golden Hour", 5],
      ["Window Light", 5],
      ["Midday", 4],
      ["Blue Hour", 4],
      ["Night", 3]
    ],
    "strengths": [
      "Excellent highlight retention",
      "Soft skin tones",
      "Forgiving exposure latitude",
      "Balanced colors",
      "Comfortable everyday look",
      "Natural JPEG output",
      "Handles mixed lighting well"
    ],
    "avoid": [
      "Dramatic landscapes",
      "Vivid sunsets",
      "Highly saturated subjects",
      "Commercial product photography",
      "Fine-art color work"
    ],
    "avoidNote": "The restrained color palette is intentional and prioritizes realism over visual impact.",
    "compare": {
      "intro": "Compared to the standard Provia simulation, this recipe provides:",
      "points": [
        "Softer highlights",
        "Lower overall contrast",
        "Reduced saturation",
        "Warmer white balance",
        "More forgiving shadows",
        "A smoother, color-negative character"
      ],
      "outro": "Rather than emulating transparency film, it offers a rendering closer to the appearance of scanned professional negative film while retaining the clean sharpness for which Provia is known."
    },
    "howto": {
      "intro": "For the most pleasing results:",
      "points": [
        "Slightly overexpose whenever possible.",
        "Favor soft natural light.",
        "Photograph candid moments.",
        "Let muted colors tell the story.",
        "Resist adding heavy contrast during editing."
      ],
      "outro": "This recipe excels when subtlety is the goal."
    },
    "ratings": [
      ["Everyday Photography", 5],
      ["Portraits", 5],
      ["Travel", 5],
      ["Documentary", 5],
      ["Family Photography", 5],
      ["Street Photography", 4],
      ["Landscapes", 4],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Although Provia was originally designed to emulate Fujichrome Provia slide film, careful adjustments to tone, color, and white balance allow it to produce images remarkably similar to modern professional color negative film. This recipe sacrifices some of Provia's crisp transparency characteristics in favor of smoother highlights, richer midtones, and more forgiving shadows. The result is an excellent everyday recipe that balances realism with a subtle film aesthetic."
      }
    ]
  },
  {
    "id": "yosemite-velvia",
    "name": "Yosemite Velvia",
    "collection": "Fujifilm",
    "origin": "adapted",
    "cameras": ["X-T1"],
    "filmSimulation": "Velvia",
    "dynamicRange": "DR100",
    "whiteBalance": "Daylight",
    "wbShiftRed": 1,
    "wbShiftBlue": -3,
    "highlight": 1,
    "shadow": 2,
    "color": 2,
    "sharpness": 2,
    "noiseReduction": -2,
    "iso": "Auto (200-800)",
    "exposureCompensation": "-1/3 to -2/3 EV",
    "lenses": ["TTArtisan 27mm f/2.8", "XF 10-24mm", "XF 18-55mm", "XF 55-200mm"],
    "adjustments": "Protecting highlights is essential for preserving detail in bright rock faces, clouds, and reflective water.\nGeneral Landscape: -1/3 EV\nBright Granite: -2/3 EV\nWaterfalls: -1/3 EV\nSnow: +2/3 EV\nForest Interiors: 0 EV",
    "notes": "Yosemite Velvia is built for scenes where nature takes center stage. Slightly underexpose, seek clean directional light, and let the X-T1's legendary color science transform granite, sky, and forest into the vivid palette that made Velvia the benchmark for landscape photography.",
    "tagline": "A landscape recipe inspired by the iconic images of Yosemite National Park. Rich greens, brilliant blue skies, crisp granite, and dramatic contrast combine to create photographs worthy of America's most famous wilderness.",
    "bestFor": "National parks, Mountains, Granite cliffs, Waterfalls",
    "tags": ["grand", "dramatic", "adventurous", "bold", "timeless"],
    "palette": [
      "Deep evergreen forests",
      "Brilliant blue skies",
      "Warm granite cliffs",
      "Rich autumn foliage",
      "Clean whites",
      "Vibrant wildflowers"
    ],
    "contrast": [
      "High",
      "Deep shadows",
      "Brilliant highlights",
      "Excellent microcontrast",
      "Strong tonal separation"
    ],
    "goodFor": [
      "National parks",
      "Mountains",
      "Granite cliffs",
      "Waterfalls",
      "Pine forests",
      "Alpine lakes",
      "Rivers",
      "Autumn foliage",
      "Desert landscapes",
      "Scenic overlooks"
    ],
    "lighting": [
      ["Sunrise", 5],
      ["Golden Hour", 5],
      ["Morning", 5],
      ["Midday", 5],
      ["Clear Blue Sky", 5],
      ["Overcast", 4],
      ["Blue Hour", 3]
    ],
    "strengths": [
      "Exceptional landscape color",
      "Rich greens and blues",
      "Crisp rock texture",
      "Dramatic contrast",
      "Outstanding sharpness",
      "Excellent JPEG output",
      "Beautiful under clear skies"
    ],
    "avoid": ["Portraits", "Weddings", "Indoor photography", "Soft pastel scenes", "High-ISO night photography"],
    "avoidNote": "This recipe intentionally favors landscapes with bold color and directional light.",
    "compare": {
      "intro": "Compared to the standard Velvia simulation, this recipe offers:",
      "points": [
        "Slightly cooler blue skies",
        "Richer evergreen tones",
        "Improved highlight control",
        "Enhanced granite texture",
        "Greater separation between warm rock and cool sky",
        "Increased landscape depth"
      ],
      "outro": "The result is reminiscent of classic large-format Yosemite landscape photography captured on Fujichrome slide film."
    },
    "howto": {
      "intro": "To achieve the best results:",
      "points": [
        "Photograph during the first or last two hours of daylight.",
        "Use a sturdy tripod whenever possible.",
        "Slightly underexpose to preserve highlights.",
        "Look for dramatic cloud formations and side lighting.",
        "Include foreground elements to enhance depth and scale."
      ],
      "outro": "This recipe rewards patience. Wait for changing weather, shifting light, or dramatic clouds, and let the landscape reveal itself."
    },
    "ratings": [
      ["Landscapes", 5],
      ["Mountains", 5],
      ["Forests", 5],
      ["National Parks", 5],
      ["Waterfalls", 5],
      ["Wildlife", 4],
      ["Portraits", 2],
      ["JPEG Ready", 5]
    ],
    "story": [
      {
        "t": "p",
        "x": "Few places are as closely associated with Fujifilm Velvia as Yosemite National Park. For decades, landscape photographers carried Velvia slide film into Yosemite Valley to capture the towering granite cliffs, waterfalls, alpine lakes, and changing light that made the park legendary."
      },
      {
        "t": "p",
        "x": "This recipe embraces that tradition while remaining practical for everyday shooting on the Fujifilm X-T1. It favors rich but believable colors, excellent shadow depth, and clean highlight detail, making it ideal for mountain landscapes and dramatic natural scenery."
      }
    ]
  },
  {
    "id": "cine-classic",
    "name": "Cine Classic",
    "collection": "Cine",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "A neutral cinematic profile with restrained colors and subtle contrast.",
    "bestFor": "Documentary, Urban exploration, Short films, Everyday storytelling",
    "tags": ["quiet", "timeless", "realistic"],
    "goodFor": ["Documentary", "Urban exploration", "Short films", "Everyday storytelling"],
    "profile": {
      "Contrast": "Medium",
      "Color": "Muted",
      "Best Use": "Documentary"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 1,
    "wbShiftBlue": -2,
    "highlight": 0,
    "shadow": 0,
    "color": -1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "0 to +1/3 EV",
    "draftWhy": "Medium contrast and muted colour: Classic Chrome at Color -1, a touch of warmth so skin stays natural."
  },
  {
    "id": "cine-warm",
    "name": "Cine Warm",
    "collection": "Cine",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Pro Neg Std",
    "tagline": "Inspired by warm Hollywood dramas.",
    "bestFor": "Portraits, Lifestyle, Golden Hour",
    "tags": ["warm", "nostalgic", "intimate"],
    "character": ["Warm highlights", "Soft shadows", "Creamy skin tones", "Rich amber color palette"],
    "goodFor": ["Portraits", "Lifestyle", "Golden Hour"],
    "profile": {
      "Contrast": "Low",
      "Color": "Warm",
      "Best Use": "Portraits"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 3,
    "wbShiftBlue": -4,
    "highlight": -1,
    "shadow": -1,
    "color": 1,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "+1/3 EV",
    "draftWhy": "Low contrast and amber warmth: soft tones on Pro Neg Std, red up and blue down for warm highlights."
  },
  {
    "id": "cine-cool",
    "name": "Cine Cool",
    "collection": "Cine",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "Designed around cool shadows and restrained saturation.",
    "bestFor": "Rain, Cities, Night streets, Winter",
    "tags": ["cold", "modern", "atmospheric"],
    "character": [
      "Blue shadows",
      "Neutral highlights",
      "Slightly desaturated colors",
      "Modern cinematic appearance"
    ],
    "goodFor": ["Rain", "Cities", "Night streets", "Winter"],
    "profile": {
      "Contrast": "Medium",
      "Color": "Cool",
      "Best Use": "Urban"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": -1,
    "wbShiftBlue": 2,
    "highlight": 0,
    "shadow": 1,
    "color": -1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-6400)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Cool, slightly desaturated: blue added to the shift, Color -1, shadows a step harder for a modern look."
  },
  {
    "id": "neo-noir",
    "name": "Neo-Noir",
    "collection": "Cine",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "Inspired by contemporary neo-noir films.",
    "bestFor": "Night, Street, Neon, Rain",
    "tags": ["dark", "suspenseful", "urban"],
    "character": ["Deep blacks", "Muted colors", "High shadow contrast", "Slight cyan shadows"],
    "goodFor": ["Night", "Street", "Neon", "Rain"],
    "profile": {
      "Contrast": "High",
      "Color": "Muted",
      "Best Use": "Night"
    },
    "drafted": true,
    "dynamicRange": "DR100",
    "whiteBalance": "Fluorescent 1",
    "wbShiftRed": 0,
    "wbShiftBlue": 1,
    "highlight": 1,
    "shadow": 2,
    "color": -1,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (800-6400)",
    "exposureCompensation": "-1/3 to -2/3 EV",
    "draftWhy": "Deep blacks and cyan shadows: Fluorescent 1 pulls a cyan cast, hard shadows, slight underexposure."
  },
  {
    "id": "blockbuster",
    "name": "Blockbuster",
    "collection": "Cine",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Velvia",
    "tagline": "A high-impact cinematic landscape recipe.",
    "bestFor": "Mountains, Oceans, Adventure, Travel",
    "tags": ["epic", "grand", "adventurous"],
    "character": ["Rich blues", "Warm highlights", "Strong contrast", "Bold skies"],
    "goodFor": ["Mountains", "Oceans", "Adventure", "Travel"],
    "profile": {
      "Contrast": "High",
      "Color": "Vibrant",
      "Best Use": "Landscapes"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 2,
    "wbShiftBlue": -3,
    "highlight": 0,
    "shadow": 1,
    "color": 1,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (400-1600)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Bold skies with warm highlights: Velvia is already strong, so Color +1 only, and DR200 to hold the sky."
  },
  {
    "id": "indie-film",
    "name": "Indie Film",
    "collection": "Cine",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "tagline": "Inspired by independent cinema.",
    "bestFor": "Coffee shops, Friends, Travel journals, Everyday life",
    "tags": ["honest", "personal", "relaxed"],
    "character": ["Soft colors", "Low contrast", "Natural lighting", "Gentle highlight roll-off"],
    "goodFor": ["Coffee shops", "Friends", "Travel journals", "Everyday life"],
    "profile": {
      "Contrast": "Low",
      "Color": "Natural",
      "Best Use": "Everyday"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 1,
    "wbShiftBlue": -1,
    "highlight": -1,
    "shadow": -1,
    "color": 0,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "+1/3 EV",
    "draftWhy": "Soft and natural: Provia with both tones softened and gentle sharpening for an easy roll-off."
  },
  {
    "id": "vintage-cinema",
    "name": "Vintage Cinema",
    "collection": "Cine",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Astia",
    "tagline": "Inspired by films from the late 1960s through early 1980s.",
    "bestFor": "Older buildings, Small towns, Road trips, Portraits",
    "tags": ["nostalgic", "romantic", "vintage"],
    "character": ["Warm whites", "Soft blacks", "Slight fade", "Gentle saturation"],
    "goodFor": ["Older buildings", "Small towns", "Road trips", "Portraits"],
    "profile": {
      "Contrast": "Low",
      "Color": "Warm",
      "Best Use": "Nostalgia"
    },
    "drafted": true,
    "dynamicRange": "DR400",
    "whiteBalance": "Daylight",
    "wbShiftRed": 3,
    "wbShiftBlue": -5,
    "highlight": -1,
    "shadow": -2,
    "color": -1,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (800-3200)",
    "exposureCompensation": "+1/3 to +2/3 EV",
    "draftWhy": "Faded 70s look: Astia with lifted (soft) shadows, warm whites and reduced saturation."
  },
  {
    "id": "hollywood-drama",
    "name": "Hollywood Drama",
    "collection": "Cine",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Pro Neg Hi",
    "bestFor": "Portraits, Dramatic lighting, Editorial",
    "tags": ["cinematic", "emotional", "professional"],
    "character": ["Strong contrast", "Rich skin tones", "Bright highlights", "Controlled saturation"],
    "goodFor": ["Portraits", "Dramatic lighting", "Editorial"],
    "profile": {
      "Contrast": "High",
      "Color": "Rich",
      "Best Use": "Editorial"
    },
    "drafted": true,
    "dynamicRange": "DR100",
    "whiteBalance": "Daylight",
    "wbShiftRed": 2,
    "wbShiftBlue": -2,
    "highlight": 1,
    "shadow": 1,
    "color": 0,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Strong contrast and rich skin: Pro Neg Hi with tones pushed one step and controlled colour."
  },
  {
    "id": "sci-fi-cine",
    "name": "Sci-Fi Cine",
    "collection": "Cine",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "bestFor": "Architecture, Night, Technology, Industry",
    "tags": ["futuristic", "clinical", "atmospheric"],
    "character": ["Cool white balance", "Cyan shadows", "Metallic tones", "Controlled saturation"],
    "goodFor": ["Architecture", "Night", "Technology", "Industry"],
    "profile": {
      "Contrast": "Medium",
      "Color": "Cool",
      "Best Use": "Architecture"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "5000K",
    "wbShiftRed": -2,
    "wbShiftBlue": 3,
    "highlight": 0,
    "shadow": 1,
    "color": -1,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (400-6400)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Cool and metallic: a lower Kelvin plus blue shift, Color -1, extra sharpness for hard surfaces."
  },
  {
    "id": "desert-cinema",
    "name": "Desert Cinema",
    "collection": "Cine",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "bestFor": "Deserts, Western towns, Dry landscapes",
    "tags": ["rugged", "sun-bleached", "cinematic"],
    "character": ["Dusty oranges", "Warm highlights", "Pale skies", "Soft contrast"],
    "goodFor": ["Deserts", "Western towns", "Dry landscapes"],
    "profile": {
      "Contrast": "Medium",
      "Color": "Warm",
      "Best Use": "Western Landscapes"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Shade",
    "wbShiftRed": 2,
    "wbShiftBlue": -3,
    "highlight": -1,
    "shadow": 0,
    "color": 0,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-1600)",
    "exposureCompensation": "+1/3 EV",
    "draftWhy": "Dusty orange warmth and pale skies: Shade WB warms everything, softer highlights keep skies light."
  },
  {
    "id": "classic-monochrome",
    "name": "Classic Monochrome",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "The balanced everyday black and white recipe.",
    "bestFor": "Everyday photography, Street, Travel, Documentary",
    "tags": ["honest", "timeless", "versatile"],
    "character": ["Neutral tones", "Medium contrast", "Excellent tonal separation", "Natural grain appearance"],
    "goodFor": ["Everyday photography", "Street", "Travel", "Documentary"],
    "profile": {
      "Contrast": "Medium",
      "Best For": "Everyday"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "0 EV",
    "draftWhy": "The neutral reference: everything at 0 except DR200 for highlight room."
  },
  {
    "id": "high-contrast",
    "name": "High Contrast",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "Designed for dramatic light.",
    "bestFor": "Architecture, Harsh sunlight, Street, Urban scenes",
    "tags": ["dramatic", "bold", "graphic"],
    "character": ["Deep blacks", "Bright whites", "Strong contrast", "Crisp detail"],
    "goodFor": ["Architecture", "Harsh sunlight", "Street", "Urban scenes"],
    "profile": {
      "Contrast": "High",
      "Best For": "Street"
    },
    "drafted": true,
    "dynamicRange": "DR100",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 2,
    "shadow": 2,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Deep blacks and bright whites: both tone curves at +2 and crisp sharpening."
  },
  {
    "id": "soft-monochrome",
    "name": "Soft Monochrome",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "A gentle grayscale with smooth transitions.",
    "bestFor": "Portraits, Fog, Rain, Quiet landscapes",
    "tags": ["calm", "elegant", "reflective"],
    "character": ["Low contrast", "Open shadows", "Soft highlights", "Rich midtones"],
    "goodFor": ["Portraits", "Fog", "Rain", "Quiet landscapes"],
    "profile": {
      "Contrast": "Low",
      "Best For": "Portraits"
    },
    "drafted": true,
    "dynamicRange": "DR400",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": -2,
    "shadow": -2,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (800-3200)",
    "exposureCompensation": "+1/3 EV",
    "draftWhy": "Low contrast and open shadows: both tones at -2 and DR400 for the gentlest roll-off."
  },
  {
    "id": "documentary-bandw",
    "name": "Documentary B&W",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "Inspired by newspaper and documentary photography.",
    "bestFor": "Street, Documentary, Travel, Everyday life",
    "tags": ["authentic", "human", "observational"],
    "character": ["Neutral gray scale", "Moderate contrast", "Strong storytelling", "Excellent skin rendering"],
    "goodFor": ["Street", "Documentary", "Travel", "Everyday life"],
    "profile": {
      "Contrast": "Medium",
      "Best For": "Journalism"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-6400)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Moderate contrast that flatters skin: a small shadow boost, otherwise neutral."
  },
  {
    "id": "fine-art",
    "name": "Fine Art",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "A refined gallery-style rendering.",
    "bestFor": "Landscapes, Portraits, Nature, Fine art prints",
    "tags": ["elegant", "minimal", "timeless"],
    "character": ["Long tonal scale", "Smooth transitions", "Rich shadow detail", "Controlled highlights"],
    "goodFor": ["Landscapes", "Portraits", "Nature", "Fine art prints"],
    "profile": {
      "Contrast": "Medium",
      "Best For": "Gallery"
    },
    "drafted": true,
    "dynamicRange": "DR400",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": -1,
    "shadow": 0,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (800-1600)",
    "exposureCompensation": "0 to -1/3 EV",
    "draftWhy": "Long tonal scale: DR400 and softer highlights for print-like detail, sharpness +1."
  },
  {
    "id": "yellow-filter",
    "name": "Yellow Filter",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome +Ye",
    "tagline": "Classic yellow-filter look.",
    "bestFor": "Landscapes, Portraits, Travel",
    "tags": ["traditional", "clean", "classic"],
    "character": ["Slightly darker skies", "Bright skin", "Natural foliage", "Balanced contrast"],
    "goodFor": ["Landscapes", "Portraits", "Travel"],
    "profile": {
      "Contrast": "Medium",
      "Best For": "Landscapes"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Let the yellow filter darken skies on its own: neutral tones keep it balanced."
  },
  {
    "id": "red-filter",
    "name": "Red Filter",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome +R",
    "tagline": "Inspired by dramatic landscape photography.",
    "bestFor": "Mountains, Architecture, Storms, Desert",
    "tags": ["epic", "powerful", "graphic"],
    "character": ["Nearly black skies", "Bright clouds", "Strong separation", "Dramatic contrast"],
    "goodFor": ["Mountains", "Architecture", "Storms", "Desert"],
    "profile": {
      "Contrast": "High",
      "Best For": "Dramatic Landscapes"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 1,
    "shadow": 1,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Near-black skies and bright clouds: the red filter plus a step of contrast each way."
  },
  {
    "id": "green-filter",
    "name": "Green Filter",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome +G",
    "tagline": "Optimized for portraiture.",
    "bestFor": "Portraits, Gardens, Nature, Lifestyle",
    "tags": ["natural", "soft", "organic"],
    "character": ["Smooth skin tones", "Light foliage", "Gentle contrast", "Rich midtones"],
    "goodFor": ["Portraits", "Gardens", "Nature", "Lifestyle"],
    "profile": {
      "Contrast": "Low",
      "Best For": "Portraits"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": -1,
    "shadow": -1,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "+1/3 EV",
    "draftWhy": "Smooth skin and gentle contrast: the green filter with softened tones and sharpness."
  },
  {
    "id": "silver-gelatin",
    "name": "Silver Gelatin",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "Inspired by traditional fiber-based silver gelatin darkroom prints.",
    "bestFor": "Fine art, Architecture, Documentary, Gallery work",
    "tags": ["traditional", "museum quality", "classic"],
    "character": ["Rich blacks", "Clean whites", "Fine tonal separation", "Crisp detail"],
    "goodFor": ["Fine art", "Architecture", "Documentary", "Gallery work"],
    "profile": {
      "Contrast": "Medium",
      "Best For": "Fine Art"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 1,
    "shadow": 1,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (400-1600)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Rich blacks and clean whites with fine separation: a step of contrast and crisp detail."
  },
  {
    "id": "noir",
    "name": "Noir",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "Film-noir inspired rendering.",
    "bestFor": "Night, Rain, Streets, Portraits",
    "tags": ["suspenseful", "moody", "cinematic"],
    "character": ["Heavy blacks", "Bright highlights", "Strong shadow contrast", "Dramatic lighting"],
    "goodFor": ["Night", "Rain", "Streets", "Portraits"],
    "profile": {
      "Contrast": "High",
      "Best For": "Night"
    },
    "drafted": true,
    "dynamicRange": "DR100",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 2,
    "shadow": 2,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (800-6400)",
    "exposureCompensation": "-2/3 EV",
    "draftWhy": "Heavy blacks and hard light: maximum contrast and deliberate underexposure."
  },
  {
    "id": "vintage-press",
    "name": "Vintage Press",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "Inspired by newspapers from the 1940s–1960s.",
    "bestFor": "Candid moments, Cities, Historical subjects",
    "tags": ["historic", "honest", "journalistic"],
    "character": ["Medium contrast", "Slightly crushed blacks", "Clean whites", "Documentary feel"],
    "goodFor": ["Candid moments", "Cities", "Historical subjects"],
    "profile": {
      "Contrast": "Medium",
      "Best For": "Documentary"
    },
    "drafted": true,
    "dynamicRange": "DR100",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 2,
    "sharpness": 0,
    "noiseReduction": 0,
    "iso": "Auto (800-6400)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Crushed blacks with clean whites: shadows +2, and NR at 0 keeps a grittier, older texture."
  },
  {
    "id": "high-key",
    "name": "High Key",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "Bright monochrome emphasizing whites.",
    "bestFor": "Portraits, Weddings, Winter, Minimalism",
    "tags": ["bright", "delicate", "clean"],
    "character": ["Bright highlights", "Open shadows", "Soft blacks", "Airy appearance"],
    "goodFor": ["Portraits", "Weddings", "Winter", "Minimalism"],
    "profile": {
      "Contrast": "Low",
      "Best For": "Weddings"
    },
    "drafted": true,
    "dynamicRange": "DR400",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": -1,
    "shadow": -2,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (800-3200)",
    "exposureCompensation": "+2/3 to +1 EV",
    "draftWhy": "Bright and airy: overexpose, protect highlights with DR400 and open the shadows fully."
  },
  {
    "id": "low-key",
    "name": "Low Key",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "Dark monochrome emphasizing shadow.",
    "bestFor": "Portraits, Stage performances, Night photography",
    "tags": ["intimate", "mysterious", "dramatic"],
    "character": ["Heavy blacks", "Selective highlights", "Strong depth", "Rich atmosphere"],
    "goodFor": ["Portraits", "Stage performances", "Night photography"],
    "profile": {
      "Contrast": "High",
      "Best For": "Studio"
    },
    "drafted": true,
    "dynamicRange": "DR100",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 1,
    "shadow": 2,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (200-3200)",
    "exposureCompensation": "-2/3 to -1 EV",
    "draftWhy": "Dark and moody: underexpose for the highlights, hard shadows for depth."
  },
  {
    "id": "infrared-style",
    "name": "Infrared Style",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome +R",
    "tagline": "An approximation of classic infrared aesthetics.",
    "bestFor": "Trees, Clouds, Mountains, Rural landscapes",
    "tags": ["surreal", "dreamlike", "powerful"],
    "character": ["Dark skies", "Bright foliage", "High separation", "Dramatic landscapes"],
    "goodFor": ["Trees", "Clouds", "Mountains", "Rural landscapes"],
    "profile": {
      "Contrast": "High",
      "Best For": "Nature"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 1,
    "shadow": 2,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (400-1600)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Dark skies and bright foliage: red filter, strong shadows. Works best in hard sun with lots of green."
  },
  {
    "id": "urban-concrete",
    "name": "Urban Concrete",
    "collection": "Monochrome",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "Built specifically for city environments.",
    "bestFor": "Cities, Bridges, Industrial areas, Street photography",
    "tags": ["modern", "gritty", "industrial"],
    "character": ["Strong textures", "Rich concrete tones", "Deep blacks", "Excellent edge definition"],
    "goodFor": ["Cities", "Bridges", "Industrial areas", "Street photography"],
    "profile": {
      "Contrast": "High",
      "Best For": "Architecture"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 1,
    "shadow": 1,
    "sharpness": 2,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Texture first: maximum sharpness and a step of contrast for concrete and steel."
  },
  {
    "id": "spring-bloom",
    "name": "Spring Bloom",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Astia",
    "tagline": "Fresh greens, pastel flowers, and soft sunlight.",
    "bestFor": "Cherry blossoms, Gardens, Parks, Portraits",
    "tags": ["fresh", "hopeful", "delicate"],
    "character": ["Gentle contrast", "Soft greens", "Warm blossoms", "Bright whites"],
    "goodFor": ["Cherry blossoms", "Gardens", "Parks", "Portraits", "Rainy mornings"],
    "profile": {
      "Contrast": "Low",
      "Best Season": "Spring"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 1,
    "wbShiftBlue": -1,
    "highlight": -1,
    "shadow": -1,
    "color": 1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-1600)",
    "exposureCompensation": "+1/3 to +2/3 EV",
    "draftWhy": "Fresh and pastel: Astia with soft tones, Color +1, and a brighter exposure for blossoms."
  },
  {
    "id": "summer-sunshine",
    "name": "Summer Sunshine",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "tagline": "Designed for long sunny days.",
    "bestFor": "Beaches, Vacations, Family, Travel",
    "tags": ["bright", "energetic", "happy"],
    "character": ["Clean blues", "Balanced greens", "Warm skin tones", "Natural contrast"],
    "goodFor": ["Beaches", "Vacations", "Family", "Travel", "Lakes"],
    "profile": {
      "Contrast": "Medium",
      "Best Season": "Summer"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 1,
    "wbShiftBlue": -1,
    "highlight": 0,
    "shadow": 0,
    "color": 1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-1600)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Clean blues and warm skin: Provia, Color +1 and a small warm shift."
  },
  {
    "id": "autumn-harvest",
    "name": "Autumn Harvest",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "Built around earthy fall colors.",
    "bestFor": "Forests, Hiking, Small towns, Farms",
    "tags": ["cozy", "rustic", "nostalgic"],
    "character": ["Rich oranges", "Warm browns", "Muted greens", "Golden highlights"],
    "goodFor": ["Forests", "Hiking", "Small towns", "Farms", "Portraits"],
    "profile": {
      "Contrast": "Medium",
      "Best Season": "Fall"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 3,
    "wbShiftBlue": -4,
    "highlight": 0,
    "shadow": 1,
    "color": 1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Earthy oranges and browns: Classic Chrome warmed up with Color +1 so the leaves stay rich."
  },
  {
    "id": "winter-frost",
    "name": "Winter Frost",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Pro Neg Std",
    "tagline": "A cooler recipe for subdued winter light.",
    "bestFor": "Snow, Ice, Mountains, Fog",
    "tags": ["quiet", "peaceful", "crisp"],
    "character": ["Neutral whites", "Cool blues", "Soft contrast", "Open shadows"],
    "goodFor": ["Snow", "Ice", "Mountains", "Fog", "Wildlife"],
    "profile": {
      "Contrast": "Low",
      "Best Season": "Winter"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": -1,
    "wbShiftBlue": 3,
    "highlight": 0,
    "shadow": -1,
    "color": -1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "+2/3 EV",
    "draftWhy": "Cool, soft winter light: blue shift, open shadows, and extra exposure so snow stays white."
  },
  {
    "id": "rainy-season",
    "name": "Rainy Season",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "Built for overcast weather.",
    "bestFor": "Cities, Umbrellas, Wet streets, Documentary",
    "tags": ["moody", "reflective", "cinematic"],
    "character": ["Rich grays", "Muted color", "Deep atmosphere", "Soft highlights"],
    "goodFor": ["Cities", "Umbrellas", "Wet streets", "Documentary"],
    "profile": {
      "Contrast": "Medium",
      "Best Season": "Rain"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 1,
    "highlight": -1,
    "shadow": 1,
    "color": -1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (800-6400)",
    "exposureCompensation": "+1/3 EV",
    "draftWhy": "Rich greys and soft highlights under cloud: Color -1, a slight blue cast and firm shadows."
  },
  {
    "id": "golden-autumn",
    "name": "Golden Autumn",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Velvia",
    "tagline": "A recipe emphasizing warm evening light.",
    "bestFor": "Sunsets, Forests, Mountains, Landscapes",
    "tags": ["majestic", "warm", "dramatic"],
    "character": ["Brilliant golds", "Rich reds", "Deep shadows", "Vibrant skies"],
    "goodFor": ["Sunsets", "Forests", "Mountains", "Landscapes"],
    "profile": {
      "Contrast": "High",
      "Best Season": "Fall Evenings"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 3,
    "wbShiftBlue": -5,
    "highlight": 0,
    "shadow": 1,
    "color": 1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-1600)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Brilliant golds in evening light: Velvia, strong warm shift, slight underexposure to keep colour dense."
  },
  {
    "id": "evergreen",
    "name": "Evergreen",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "tagline": "Designed for conifer forests.",
    "bestFor": "Pacific Northwest, Pine forests, Trails, Wildlife",
    "tags": ["calm", "wild", "natural"],
    "character": ["Deep forest greens", "Natural browns", "Balanced contrast", "Cool shadows"],
    "goodFor": ["Pacific Northwest", "Pine forests", "Trails", "Wildlife"],
    "profile": {
      "Contrast": "Medium",
      "Best Season": "Year-Round Forests"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": -1,
    "wbShiftBlue": 1,
    "highlight": 0,
    "shadow": 1,
    "color": 0,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (400-3200)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Deep conifer greens and cool shadows: Provia with a slight cool shift and firm shadows."
  },
  {
    "id": "wildflower-season",
    "name": "Wildflower Season",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Velvia",
    "tagline": "Made for colorful meadows.",
    "bestFor": "Wildflowers, Gardens, Butterflies, Macro",
    "tags": ["vibrant", "joyful", "alive"],
    "character": ["Vibrant flowers", "Bright blues", "Fresh greens", "Crisp detail"],
    "goodFor": ["Wildflowers", "Gardens", "Butterflies", "Macro"],
    "profile": {
      "Contrast": "High",
      "Best Season": "Late Spring"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 1,
    "wbShiftBlue": -1,
    "highlight": 0,
    "shadow": 0,
    "color": 1,
    "sharpness": 2,
    "noiseReduction": -2,
    "iso": "Auto (400-1600)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Vibrant and crisp for meadows and macro: Velvia, maximum sharpness, slight underexposure."
  },
  {
    "id": "fog-and-mist",
    "name": "Fog & Mist",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Astia",
    "tagline": "A low-contrast recipe for atmospheric mornings.",
    "bestFor": "Fog, Forests, Lakes, Rural landscapes",
    "tags": ["dreamlike", "quiet", "ethereal"],
    "character": ["Soft contrast", "Gentle highlights", "Cool tones", "Delicate detail"],
    "goodFor": ["Fog", "Forests", "Lakes", "Rural landscapes"],
    "profile": {
      "Contrast": "Low",
      "Best Season": "Foggy Days"
    },
    "drafted": true,
    "dynamicRange": "DR400",
    "whiteBalance": "Auto",
    "wbShiftRed": -1,
    "wbShiftBlue": 2,
    "highlight": -2,
    "shadow": -1,
    "color": -1,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (800-3200)",
    "exposureCompensation": "+2/3 EV",
    "draftWhy": "Soft and cool: Astia with the lowest highlights, a blue shift and extra exposure for fog."
  },
  {
    "id": "campfire-nights",
    "name": "Campfire Nights",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Pro Neg Hi",
    "tagline": "Optimized for warm artificial light.",
    "bestFor": "Campfires, Cabins, Evening gatherings, Lantern light",
    "tags": ["intimate", "cozy", "storytelling"],
    "character": ["Warm amber glow", "Deep shadows", "Rich reds", "Natural skin tones"],
    "goodFor": ["Campfires", "Cabins", "Evening gatherings", "Lantern light"],
    "profile": {
      "Contrast": "High",
      "Best Season": "Summer/Fall Nights"
    },
    "drafted": true,
    "dynamicRange": "DR100",
    "whiteBalance": "Incandescent",
    "wbShiftRed": 6,
    "wbShiftBlue": -4,
    "highlight": 0,
    "shadow": 1,
    "color": 1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Warm amber glow with deep shadows: Incandescent tames the orange, the red shift adds part of it back."
  },
  {
    "id": "winter-nights",
    "name": "Winter Nights",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "Designed for blue-hour and evening scenes.",
    "bestFor": "Holiday lights, Streets, Snowfall, Night walks",
    "tags": ["peaceful", "quiet", "cinematic"],
    "character": ["Cool shadows", "Controlled highlights", "Neutral blacks", "Subtle saturation"],
    "goodFor": ["Holiday lights", "Streets", "Snowfall", "Night walks"],
    "profile": {
      "Contrast": "Medium",
      "Best Season": "Winter Evenings"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Fluorescent 2",
    "wbShiftRed": 0,
    "wbShiftBlue": 2,
    "highlight": -1,
    "shadow": 1,
    "color": -1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Cool shadows and subtle colour for holiday lights: controlled highlights, Color -1."
  },
  {
    "id": "harvest-fields",
    "name": "Harvest Fields",
    "collection": "Seasonal",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "tagline": "Inspired by farmland at the end of summer.",
    "bestFor": "Farms, Wheat fields, Country roads, Barns",
    "tags": ["rural", "timeless", "honest"],
    "character": ["Warm yellows", "Natural greens", "Rich earth tones", "Balanced contrast"],
    "goodFor": ["Farms", "Wheat fields", "Country roads", "Barns"],
    "profile": {
      "Contrast": "Medium",
      "Best Season": "Late Summer/Fall"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 2,
    "wbShiftBlue": -3,
    "highlight": 0,
    "shadow": 0,
    "color": 1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (400-1600)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Warm yellows and earth tones: Provia, Color +1 and a warm shift."
  },
  {
    "id": "midnight-chrome",
    "name": "Midnight Chrome",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "A muted documentary recipe for city nights.",
    "bestFor": "Street photography, Downtown districts, Rain-soaked pavement, Urban exploration",
    "tags": ["quiet", "cinematic", "observational"],
    "character": ["Cool shadows", "Muted colors", "Rich blacks", "Excellent highlight control"],
    "goodFor": ["Street photography", "Downtown districts", "Rain-soaked pavement", "Urban exploration"],
    "profile": {
      "Best For": "Documentary"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Fluorescent 2",
    "wbShiftRed": -1,
    "wbShiftBlue": 2,
    "highlight": -1,
    "shadow": 1,
    "color": -1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Muted and cool for city nights: highlights held back for street lights, deep shadows."
  },
  {
    "id": "neon-nights",
    "name": "Neon Nights",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "Built around colorful neon lighting.",
    "bestFor": "Neon signs, Arcades, Downtown nightlife, Storefronts",
    "tags": ["retro", "vibrant", "urban"],
    "character": ["Rich blues", "Controlled reds", "Bright signs", "Deep contrast"],
    "goodFor": ["Neon signs", "Arcades", "Downtown nightlife", "Storefronts"],
    "profile": {
      "Best For": "Neon Streets"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "4000K",
    "wbShiftRed": -1,
    "wbShiftBlue": 3,
    "highlight": -1,
    "shadow": 2,
    "color": 1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "-2/3 EV",
    "draftWhy": "Rich blues and bright signs: cool Kelvin, Color +1, underexpose to keep neon from clipping."
  },
  {
    "id": "rain-after-dark",
    "name": "Rain After Dark",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "Optimized for wet streets and reflected light.",
    "bestFor": "Rain, Crosswalks, Reflections, Umbrellas",
    "tags": ["atmospheric", "lonely", "cinematic"],
    "character": ["Deep blacks", "Reflective highlights", "Cool shadows", "Muted saturation"],
    "goodFor": ["Rain", "Crosswalks", "Reflections", "Umbrellas"],
    "profile": {
      "Best For": "Rainy Cities"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Fluorescent 1",
    "wbShiftRed": 0,
    "wbShiftBlue": 2,
    "highlight": 0,
    "shadow": 2,
    "color": -1,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Deep blacks and cool reflections: hard shadows, muted colour, sharpening for wet surfaces."
  },
  {
    "id": "moonlight",
    "name": "Moonlight",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "tagline": "A natural-looking low-light recipe.",
    "bestFor": "Moonlit landscapes, Camping, Lakes, Rural scenes",
    "tags": ["peaceful", "quiet", "natural"],
    "character": ["Neutral blues", "Gentle highlights", "Soft contrast", "Open shadows"],
    "goodFor": ["Moonlit landscapes", "Camping", "Lakes", "Rural scenes"],
    "profile": {
      "Best For": "Landscapes"
    },
    "drafted": true,
    "dynamicRange": "DR400",
    "whiteBalance": "4000K",
    "wbShiftRed": 0,
    "wbShiftBlue": 2,
    "highlight": -1,
    "shadow": -1,
    "color": -1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Natural low light: a cool Kelvin for moonlit blue, soft tones, DR400 (needs ISO 800+)."
  },
  {
    "id": "astro-night",
    "name": "Astro Night",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "tagline": "Designed for dark skies.",
    "bestFor": "Milky Way, Stars, Night landscapes, Mountains",
    "tags": ["infinite", "quiet", "wonder"],
    "character": ["Clean whites", "Neutral blues", "Low saturation", "Maximum detail"],
    "goodFor": ["Milky Way", "Stars", "Night landscapes", "Mountains"],
    "profile": {
      "Best For": "Stars"
    },
    "drafted": true,
    "dynamicRange": "DR100",
    "whiteBalance": "4000K",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 0,
    "color": -2,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "ISO 3200-6400",
    "exposureCompensation": "0 EV",
    "draftWhy": "Clean whites and neutral blues: low saturation and NR -2 to keep stars as detail, not mush."
  },
  {
    "id": "city-lights",
    "name": "City Lights",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Pro Neg Hi",
    "tagline": "A balanced urban night recipe.",
    "bestFor": "Downtown, Festivals, Public squares, Evening markets",
    "tags": ["alive", "modern", "energetic"],
    "character": ["Rich contrast", "Warm streetlights", "Neutral skin tones", "Bright signage"],
    "goodFor": ["Downtown", "Festivals", "Public squares", "Evening markets"],
    "profile": {
      "Best For": "Urban"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 2,
    "wbShiftBlue": -2,
    "highlight": 0,
    "shadow": 1,
    "color": 0,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "-1/3 EV",
    "draftWhy": "Balanced night city: Auto WB keeps skin neutral, a warm shift keeps street lights glowing."
  },
  {
    "id": "subway-stories",
    "name": "Subway Stories",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Classic Chrome",
    "tagline": "Built for underground stations and transit.",
    "bestFor": "Train stations, Subways, Bus terminals, Industrial scenes",
    "tags": ["documentary", "urban", "gritty"],
    "character": ["Strong shadows", "Neutral whites", "Slight desaturation", "High texture"],
    "goodFor": ["Train stations", "Subways", "Bus terminals", "Industrial scenes"],
    "profile": {
      "Best For": "Transit"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Fluorescent 3",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 0,
    "shadow": 2,
    "color": -1,
    "sharpness": 2,
    "noiseReduction": -1,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Strong shadows and texture under tubes: Fluorescent WB neutralises the green, maximum sharpness."
  },
  {
    "id": "noir-streets",
    "name": "Noir Streets",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Monochrome",
    "tagline": "Classic black-and-white night photography.",
    "bestFor": "Alleyways, Rain, Shadows, Portraits",
    "tags": ["film noir", "suspenseful", "dramatic"],
    "character": ["Deep blacks", "Brilliant highlights", "Strong contrast", "Dramatic lighting"],
    "goodFor": ["Alleyways", "Rain", "Shadows", "Portraits"],
    "profile": {
      "Best For": "Black & White"
    },
    "drafted": true,
    "dynamicRange": "DR100",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": 2,
    "shadow": 2,
    "sharpness": 1,
    "noiseReduction": -2,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "-2/3 EV",
    "draftWhy": "Black-and-white night: maximum contrast and underexposure for pools of light."
  },
  {
    "id": "campfire",
    "name": "Campfire",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Pro Neg Std",
    "tagline": "Designed for warm firelight.",
    "bestFor": "Campfires, Cabins, Family gatherings, Lanterns",
    "tags": ["cozy", "rustic", "storytelling"],
    "character": ["Warm amber tones", "Soft highlights", "Gentle shadows", "Beautiful skin"],
    "goodFor": ["Campfires", "Cabins", "Family gatherings", "Lanterns"],
    "profile": {
      "Best For": "Firelight"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Incandescent",
    "wbShiftRed": 5,
    "wbShiftBlue": -3,
    "highlight": -1,
    "shadow": -1,
    "color": 1,
    "sharpness": -1,
    "noiseReduction": -2,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Gentle firelight for faces: softer tones than Campfire Nights, warmth kept with the red shift."
  },
  {
    "id": "festival-lights",
    "name": "Festival Lights",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Velvia",
    "tagline": "Made for colorful evening celebrations.",
    "bestFor": "Carnivals, Fireworks, Holiday lights, Concerts",
    "tags": ["celebratory", "colorful", "energetic"],
    "character": ["Rich reds", "Brilliant blues", "Vibrant yellows", "Strong contrast"],
    "goodFor": ["Carnivals", "Fireworks", "Holiday lights", "Concerts"],
    "profile": {
      "Best For": "Events"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 1,
    "wbShiftBlue": -1,
    "highlight": -1,
    "shadow": 1,
    "color": 0,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (1600-6400)",
    "exposureCompensation": "-2/3 EV",
    "draftWhy": "Vibrant colour at night: Velvia already saturates, so Color 0 and underexposure to protect lights."
  },
  {
    "id": "blue-hour",
    "name": "Blue Hour",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Astia",
    "tagline": "Optimized for the brief period after sunset.",
    "bestFor": "Waterfronts, Skylines, Bridges, Coastal scenes",
    "tags": ["calm", "elegant", "dreamlike"],
    "character": ["Cool blues", "Soft oranges", "Gentle contrast", "Smooth transitions"],
    "goodFor": ["Waterfronts", "Skylines", "Bridges", "Coastal scenes"],
    "profile": {
      "Best For": "Twilight"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Daylight",
    "wbShiftRed": 0,
    "wbShiftBlue": 2,
    "highlight": -1,
    "shadow": 0,
    "color": 1,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (800-3200)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Cool blues with soft orange city lights: Daylight WB keeps the sunset warmth, blue shift for the sky."
  },
  {
    "id": "twilight-city",
    "name": "Twilight City",
    "collection": "Night",
    "origin": "adapted",
    "concept": true,
    "cameras": ["X-T1"],
    "filmSimulation": "Provia",
    "tagline": "A balanced recipe for fading daylight.",
    "bestFor": "Architecture, Skylines, Evening walks, Travel",
    "tags": ["relaxed", "timeless", "modern"],
    "character": ["Neutral color", "Open shadows", "Soft highlights", "Natural contrast"],
    "goodFor": ["Architecture", "Skylines", "Evening walks", "Travel"],
    "profile": {
      "Best For": "Evening Architecture"
    },
    "drafted": true,
    "dynamicRange": "DR200",
    "whiteBalance": "Auto",
    "wbShiftRed": 0,
    "wbShiftBlue": 0,
    "highlight": -1,
    "shadow": -1,
    "color": 0,
    "sharpness": 0,
    "noiseReduction": -2,
    "iso": "Auto (800-3200)",
    "exposureCompensation": "0 EV",
    "draftWhy": "Neutral and open for fading light: Provia with softened tones."
  }
];
