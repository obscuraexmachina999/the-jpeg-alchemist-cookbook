/*
 * Community settings.
 *
 * Accounts, profiles, the feed, the forum, sync and recipe sharing switch on
 * when these two values are filled in. Find them in your Supabase project:
 * Project Settings → API. The anon key is meant to be public; your data is
 * protected by the security rules in supabase/schema.sql.
 * Never put the service_role key here.
 *
 * Setup steps are in README.md ("Turning on accounts and the community").
 */
window.CB_CONFIG = {
  supabaseUrl: "",       // e.g. "https://abcdefghijkl.supabase.co"
  supabaseAnonKey: "",   // the long "anon public" key
  siteUrl: "",           // optional: your site's address, e.g. "https://yourname.github.io/the-jpeg-alchemist-cookbook/"
  demo: false            // true = try the community features with a pretend, in-browser backend (nothing is saved online)
};
