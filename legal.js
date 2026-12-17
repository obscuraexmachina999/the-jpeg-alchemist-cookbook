/*
 * Legal documents shown in the Legal section and linked from sign-up.
 *
 * Bump `version` (and `updated`) whenever you change the Terms or Privacy
 * Policy: signed-in members are then asked to review and accept the new
 * version. Block types: h (heading), p (paragraph), ul (list).
 * In text, **bold** works, and emails and web addresses become links.
 *
 * These were drafted as a solid starting point, not legal advice. Have a
 * lawyer review them before relying on them.
 */
window.LEGAL = (() => {
  const OWNER = "Bobby L. Banks Jr.";
  const EMAIL = "leakwiremedia@hotmail.com";
  const ADDRESS = "170 Second St, PO Box 873, Morton, WA 98356, USA";
  const APP = "JPEG Alchemist CookBook";
  const contact = `${OWNER}, ${ADDRESS}. Email: ${EMAIL}`;

  return {
    version: "2026-12-17",
    updated: "17 December 2026",
    owner: OWNER, email: EMAIL, address: ADDRESS,
    docs: [
      {
        id: "terms", title: "Terms of Service",
        lead: `The rules for using ${APP}. Please read them: by creating an account or using the community features, you agree to them.`,
        blocks: [
          { t: "h", x: "1. Who we are" },
          { t: "p", x: `${APP} (the "CookBook", "we", "us") is run by ${OWNER}. Contact: ${contact}.` },
          { t: "h", x: "2. Accepting these terms" },
          { t: "p", x: "You can browse recipes and the guide without an account. If you create an account, or post, comment, share or upload anything, you agree to these Terms, the Privacy Policy, the Community Guidelines and the Copyright Policy. If you don't agree, please don't use the community features." },
          { t: "h", x: "3. Who can use the community" },
          { t: "ul", items: [
            "You must be at least 13 years old. If you live in the European Economic Area or the United Kingdom, you must be at least the age of digital consent in your country (up to 16), or have permission from a parent or guardian.",
            "You must not be barred from using the service under applicable law, and you must not have been banned from the CookBook before.",
            "One person per account. Accounts may not be sold, shared or transferred."
          ] },
          { t: "h", x: "4. Your account" },
          { t: "p", x: "Give accurate sign-up information and keep your password secret. You're responsible for what happens under your account. Tell us at " + EMAIL + " if you think someone else has access to it. Your username must not impersonate anyone or mislead people about who you are." },
          { t: "h", x: "5. Your content" },
          { t: "p", x: "\"Your content\" means everything you post or upload: photos, captions, comments, forum threads and replies, shared recipes, profile text and links." },
          { t: "ul", items: [
            "**You keep ownership** of your content.",
            "To run the service, you give us a worldwide, non-exclusive, royalty-free licence to host, store, copy, display and distribute your content within the CookBook, and to make technical changes needed for that (such as resizing photos). This licence ends when you delete the content or your account, except for copies kept for a limited time in backups, and forum replies that other members have quoted.",
            "Recipes you share publicly may be viewed, copied onto cameras and adapted by other members. That is the point of sharing them.",
            "You promise you own your content or have permission to post it, and that posting it doesn't break the law or anyone else's rights, including copyright, privacy and the rights of people shown in your photos.",
            "We don't claim any right to sell your photos or use them in advertising."
          ] },
          { t: "h", x: "6. What's not allowed" },
          { t: "p", x: "Follow the Community Guidelines. In addition, you must not:" },
          { t: "ul", items: [
            "break the law, or help anyone else do so;",
            "hack, probe or overload the service, get around its security or rate limits, or access accounts or data that aren't yours;",
            "scrape, harvest or bulk-download other members' content or personal information;",
            "upload malware, or use the service to send spam or unsolicited advertising;",
            "impersonate any person or organisation, or misrepresent your connection to them."
          ] },
          { t: "h", x: "7. Our content" },
          { t: "p", x: `The CookBook's text, design, code and original recipes are © 2026 ${OWNER}, all rights reserved. You may use the recipes on your own cameras and share photos made with them. Don't copy, republish or sell the recipes, guide or app without written permission. Fujifilm, X-Trans and the film simulation names are trademarks of FUJIFILM Corporation; the CookBook is independent and not affiliated with or endorsed by Fujifilm.` },
          { t: "h", x: "8. Moderation, suspension and termination" },
          { t: "p", x: "We may review, hide or remove content, and suspend or close accounts, that we reasonably believe break these Terms or the Guidelines, put others at risk, or expose us to legal liability. Where reasonable, we'll tell you why. You can ask us to reconsider by emailing " + EMAIL + ". You can delete your account at any time from your Account page." },
          { t: "h", x: "9. Links and other services" },
          { t: "p", x: "Profiles, posts and pages may link to other websites, including Ko-fi for support payments. We don't control those sites and aren't responsible for them; their own terms and privacy policies apply." },
          { t: "h", x: "10. Free to use, and donations" },
          { t: "p", x: `${APP} is free. There are no subscriptions, paid features or fees, and every feature is available to everyone. You can support the project with a donation through Ko-fi if you'd like to. Donations are voluntary gifts: they're not a purchase, don't buy any goods, services, access or special treatment, and aren't refundable through us. Ko-fi handles all payments under its own terms, and we never see your card details. If you have a problem with a donation, contact Ko-fi or ${EMAIL}.` },
          { t: "h", x: "11. Changes to the service and these terms" },
          { t: "p", x: "The CookBook is a free, independent project. We may change, pause or stop features at any time. We may update these Terms; if the changes are significant, we'll ask signed-in members to review and accept them. The date at the top shows the latest version." },
          { t: "h", x: "12. Disclaimers" },
          { t: "p", x: "The service and all recipes are provided \"as is\" and \"as available\", without warranties of any kind, to the fullest extent the law allows. Recipe results depend on your camera, firmware, lens and light. We don't guarantee the service will be uninterrupted, secure or error-free, or that content posted by members is accurate. Members' content is their own and doesn't represent our views." },
          { t: "h", x: "13. Limitation of liability" },
          { t: "p", x: "To the fullest extent the law allows, we won't be liable for any indirect, incidental, special, consequential or punitive damages, or for lost data, profits or goodwill, arising from your use of the service. Our total liability for any claim relating to the service is limited to US $50. Some places don't allow these limits, so they may not fully apply to you; nothing in these Terms limits rights you have under consumer protection law that can't be waived." },
          { t: "h", x: "14. Indemnity" },
          { t: "p", x: "If someone brings a claim against us because of your content or your breach of these Terms, you agree to cover our reasonable losses and costs, to the extent the law allows." },
          { t: "h", x: "15. Governing law and disputes" },
          { t: "p", x: "These Terms are governed by the laws of the State of Washington, USA, without regard to its conflict-of-law rules. Please contact us first so we can try to resolve any problem informally. If that fails, disputes will be decided by the state or federal courts located in Lewis County, Washington, unless the law where you live gives you the right to bring proceedings in your local courts." },
          { t: "h", x: "16. General" },
          { t: "p", x: "If any part of these Terms can't be enforced, the rest still applies. Not enforcing a term isn't a waiver of it. These Terms, together with the policies they mention, are the whole agreement between you and us about the service." },
          { t: "h", x: "17. Contact" },
          { t: "p", x: contact }
        ]
      },
      {
        id: "privacy", title: "Privacy Policy",
        lead: "What we collect, why, who it's shared with, and the choices and rights you have.",
        blocks: [
          { t: "h", x: "1. Who is responsible for your data" },
          { t: "p", x: `${OWNER} is the controller of the personal data described here. Contact: ${contact}.` },
          { t: "h", x: "2. Using the CookBook without an account" },
          { t: "p", x: "You can browse without an account. Your favourites, drafts, lens list and draft photos are then stored only in your own browser (local storage and IndexedDB) and never sent to us. We don't use analytics, advertising or tracking cookies." },
          { t: "h", x: "3. What we collect when you have an account" },
          { t: "ul", items: [
            "**Account data:** email address, username, and your password (stored only as a secure hash by our authentication provider; we never see it).",
            "**Profile data you choose to add:** display name, About me, camera, location, avatar, banner, profile theme and links to your other accounts.",
            "**Content you post:** photos, captions, comments, likes, forum threads and replies, places you describe, and recipes you share. This content is public.",
            "**Synced data:** your drafts, favourites and lens list, if you're signed in. This stays private to you.",
            "**Consent records:** which version of these terms you accepted and when.",
            "**Reports** you file about content, and moderation decisions.",
            "**Technical data:** our hosting providers automatically process IP addresses, browser and device information and request logs to deliver the service and keep it secure."
          ] },
          { t: "p", x: "Photos are resized and re-encoded in your browser before upload. This strips embedded metadata, including GPS location, from the image files. Locations you type into a post or the Places to shoot board are public, so share only what you're comfortable with." },
          { t: "h", x: "4. Why we use it, and our legal bases" },
          { t: "p", x: "If you're in the EEA or UK, the GDPR requires a legal basis for each use of your data:" },
          { t: "ul", items: [
            "**To provide your account and the community** (sign-in, profile, posting, syncing, showing your content): performance of our contract with you (the Terms).",
            "**To keep the service safe** (security, preventing spam and abuse, rate limits, moderation, handling reports): our legitimate interest in running a safe community.",
            "**To send service emails** (confirming your email, password resets, important changes to these terms): performance of contract and legitimate interest. We don't send marketing email.",
            "**To keep records of consent and moderation, and to respond to valid legal requests:** legal obligation and legitimate interest.",
            "**Optional profile details and public locations:** your consent, given by choosing to add them. You can remove them at any time."
          ] },
          { t: "h", x: "5. Who we share it with" },
          { t: "p", x: "We don't sell or rent your personal data, and we don't share it for advertising. We use these service providers, who process data on our behalf under their own security and data-protection terms:" },
          { t: "ul", items: [
            "**Supabase** (database, authentication, image storage and service emails).",
            "**GitHub Pages** (hosting the website files).",
            "**Ko-fi**, only if you choose to follow the support link. Ko-fi's own privacy policy then applies."
          ] },
          { t: "p", x: "We may disclose data if the law requires it, to protect people's safety, or to defend our legal rights. Anything you post publicly can be seen by anyone on the internet." },
          { t: "h", x: "6. International transfers" },
          { t: "p", x: "Our providers may process data in the United States and other countries. Where the GDPR applies, they rely on approved safeguards such as the European Commission's Standard Contractual Clauses." },
          { t: "h", x: "7. How long we keep it" },
          { t: "ul", items: [
            "Account, profile, synced data, photos, feed posts, comments, likes and shared recipes: until you delete them or your account.",
            "Forum threads and replies: if you delete your account, they stay so conversations still make sense, but your name and profile are removed from them. Delete individual posts first if you want them gone.",
            "Reports and moderation records: up to 12 months after they're resolved, unless needed longer for a legal claim.",
            "Server logs and backups kept by our providers: typically up to 30 days."
          ] },
          { t: "h", x: "8. Your rights and choices" },
          { t: "ul", items: [
            "**Access and portability:** download a copy of your data from Account → Your data.",
            "**Correction:** edit your profile at any time.",
            "**Deletion:** delete posts individually, or your whole account from Account → Your data.",
            "**Objection and restriction:** you can object to processing based on legitimate interests, or ask us to restrict it.",
            "**Withdrawing consent:** remove optional details at any time; this doesn't affect earlier processing.",
            "**Complaints:** you can complain to your local data protection authority, but please contact us first so we can try to help."
          ] },
          { t: "p", x: "To exercise any right, use the tools on your Account page or email " + EMAIL + ". We'll respond within the time the law requires (usually one month)." },
          { t: "h", x: "9. California residents" },
          { t: "p", x: "Under the CCPA/CPRA you have the right to know what personal information we collect (listed above), to delete it, to correct it, and not to be discriminated against for using these rights. We do not sell or share personal information as those laws define it, and we don't use sensitive personal information to infer characteristics about you." },
          { t: "h", x: "10. Children" },
          { t: "p", x: "The community isn't for children under 13, and we don't knowingly collect their personal data. If you believe a child has created an account, email us and we'll delete it." },
          { t: "h", x: "11. Security" },
          { t: "p", x: "Connections are encrypted (HTTPS), passwords are hashed, and database rules ensure members can only change their own content. No system is perfectly secure, so please use a strong, unique password." },
          { t: "h", x: "12. Changes" },
          { t: "p", x: "If we make significant changes to this policy, we'll ask signed-in members to review them. The date at the top shows the latest version." },
          { t: "h", x: "13. Contact" },
          { t: "p", x: contact }
        ]
      },
      {
        id: "guidelines", title: "Community Guidelines",
        lead: "This is a place to share light, colour and craft. Keep it friendly, honest and safe.",
        blocks: [
          { t: "h", x: "Be kind" },
          { t: "ul", items: [
            "Critique the photo, not the person. Be specific and constructive.",
            "No harassment, bullying, threats, hate speech or discrimination based on who someone is.",
            "Disagree politely. Leave a conversation that's going nowhere."
          ] },
          { t: "h", x: "Post your own work" },
          { t: "ul", items: [
            "Only upload photos you took, or have clear permission to post.",
            "Credit recipes you adapted from someone else.",
            "Self-promotion belongs in your profile links and in Show & critique. Don't spam threads, comments or replies with links."
          ] },
          { t: "h", x: "Respect people's privacy" },
          { t: "ul", items: [
            "Don't post other people's personal information (addresses, phone numbers, private photos), and don't track or expose anyone.",
            "Be thoughtful about photos of identifiable people, especially children, and remove them if asked.",
            "Your own location is yours to share. Don't reveal anyone else's home or whereabouts."
          ] },
          { t: "h", x: "Places to shoot" },
          { t: "ul", items: [
            "Say if a place needs a permit, has limited access, or is on private land. Follow local laws and the landowner's rules.",
            "Leave no trace. Don't encourage trespassing or risky behaviour for a shot.",
            "Keep fragile or sensitive locations vague: nesting sites, rare plants and sacred or protected places.",
            "Note hazards (tides, cliffs, weather) so others stay safe."
          ] },
          { t: "h", x: "Keep it appropriate" },
          { t: "ul", items: [
            "No sexually explicit content or nudity, no graphic violence or gore, and nothing illegal.",
            "No scams, malware, phishing or misleading links.",
            "No impersonating other people or brands."
          ] },
          { t: "h", x: "Reports and enforcement" },
          { t: "p", x: "Use the Report button on any post, comment, thread, recipe or profile. Moderators may hide content, lock threads, and suspend or ban accounts. Serious or repeated breaches mean a permanent ban. Illegal content may be reported to the authorities." }
        ]
      },
      {
        id: "copyright", title: "Copyright & Takedown Policy",
        lead: "How to report content you believe infringes your copyright, and how to respond if your content was removed.",
        blocks: [
          { t: "p", x: "We respect creators' rights and respond to notices that meet the requirements of the US Digital Millennium Copyright Act (17 U.S.C. § 512) and similar laws." },
          { t: "h", x: "Sending a takedown notice" },
          { t: "p", x: "Email or mail our designated agent with:" },
          { t: "ul", items: [
            "your physical or electronic signature;",
            "a description of the copyrighted work you say is infringed;",
            "the link to the content on the CookBook you want removed;",
            "your name, address, phone number and email;",
            "a statement that you have a good-faith belief the use isn't authorised by the copyright owner, its agent or the law;",
            "a statement, under penalty of perjury, that the information in your notice is accurate and that you are the copyright owner or authorised to act for them."
          ] },
          { t: "h", x: "Designated agent" },
          { t: "p", x: `${contact}. Subject line: "Copyright notice".` },
          { t: "h", x: "Counter-notice" },
          { t: "p", x: "If your content was removed and you believe that was a mistake or misidentification, send a counter-notice with: your signature; the content that was removed and where it appeared; a statement under penalty of perjury that you have a good-faith belief it was removed by mistake or misidentification; your name, address and phone number; and your consent to the jurisdiction of the federal court for your address (or, if you're outside the US, any judicial district where we may be found), and to accept service from the person who sent the original notice. We may restore the content after 10 business days unless the complainant tells us they've filed a court action." },
          { t: "h", x: "Repeat infringers" },
          { t: "p", x: "We close the accounts of members who repeatedly infringe others' copyright." },
          { t: "h", x: "Misuse" },
          { t: "p", x: "Knowingly misrepresenting that material is infringing, or was removed by mistake, can make you liable for damages under 17 U.S.C. § 512(f)." }
        ]
      },
      {
        id: "cookies", title: "Cookies & Local Storage",
        lead: "The CookBook doesn't use tracking or advertising cookies.",
        blocks: [
          { t: "p", x: "We only store what the app needs to work, so no consent banner is needed. Everything below is strictly necessary for features you use:" },
          { t: "ul", items: [
            "**fsr:favourites, fsr:drafts, fsr:lenses** (local storage): your favourites, recipe drafts and lens list, kept in your browser.",
            "**fsr-photos** (IndexedDB): photos you add to drafts, kept in your browser.",
            "**sb-…-auth-token** (local storage, only if you sign in): keeps you signed in. Removed when you sign out.",
            "**sb-…-code-verifier** (local storage, briefly): part of the secure sign-in and password-reset flow."
          ] },
          { t: "p", x: "Fonts and scripts are served from this website, not from third-party networks. You can clear all of this at any time in your browser's site settings; you'll lose drafts that aren't synced to an account." }
        ]
      },
      {
        id: "disclaimer", title: "Disclaimer",
        lead: "Important notes about recipes, member content and places.",
        blocks: [
          { t: "ul", items: [
            "Recipes are starting points. Results vary with camera body, sensor, firmware, lens, light and exposure. Drafted recipes are untested until marked otherwise.",
            "The CookBook is independent and not affiliated with, endorsed by or sponsored by FUJIFILM Corporation. Product names are trademarks of their owners.",
            "Posts, comments, recipes and places shared by members are their own views and information. We don't verify them and aren't responsible for them.",
            "Visiting a place mentioned here is at your own risk. Check access rights, permits, local laws, weather and safety conditions before you go.",
            "Links to other websites are provided for convenience; we don't control or endorse them."
          ] }
        ]
      }
    ]
  };
})();
