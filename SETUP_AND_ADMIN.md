# Setup, editing and admin access

## 1. Open the project

Extract the ZIP. Open the Gani_Wakzin_XR_Portfolio_V3 folder in VS Code.
Use Node.js 22.13.0 or newer, as required by package.json.

## 2. Install and build

Run these commands from the extracted project folder:

```sh
npm ci
npm run build
```

The source uses Vinext/React, Vite and Cloudflare Workers. A clean extracted
copy defaults to the portable development profile. The original hosting
identity is in .openai/hosting.json; it refers to your existing Sites project.
A different host/account needs its own deployment configuration.

## 3. Initialize the LOCAL development database

After the first successful build creates dist/server/wrangler.json, run each
migration once, in this order, from the project root:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_eminent_freak.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_slim_gorgon.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_admin_auth.sql
```

These commands update only the local database. Do not replay them against an
already-initialized database. The application inserts its original seed
projects/profile on the first request to an initialized empty schema.
Production data and uploaded media are separate from this local database.

## 4. Run locally

Copy .dev.vars.example to .dev.vars in the project folder. The example selects
the portable starter's test identity for LOCAL development only.

```sh
npm run dev
```

Open the local address printed by the development server. Keep the portable
preview on loopback. The server's optional built-in mock sign-in is available
only in portable loopback development, not in the production build. To use it,
visit this relative route on the local development address:

```text
/signin-with-chatgpt?return_to=/admin
```

It simulates the starter identity seedy@sites.test. The local .dev.vars example
sets ADMIN_EMAIL to that same test address so the admin can be exercised locally.
Use your real owner email and trusted authentication in a production deployment;
the test identity is not a production account or password.

For a local preview of an already built Worker, npm start is also available,
but it does not provide the portable mock sign-in flow.

## 5. Admin dashboard on your current published portfolio

Open:
https://wakzin.up.railway.app/admin

On Railway, sign in with the owner password on the sign-in page. The owner
email is ADMIN_EMAIL and the sign-in password is seeded from ADMIN_PASSWORD;
after the first boot the password is stored hashed in the database. Use
"Forgot password?" on the sign-in page to receive a 6-digit verification code
by email and set a new password. Changing ADMIN_PASSWORD on the host also
resets the stored password on the next start.

Verification emails are sent through Resend. Set RESEND_API_KEY on the host to
enable them; EMAIL_FROM is optional and defaults to
onboarding@resend.dev (Resend's test sender, which can deliver to the Resend
account owner's address).

Dashboard sections:

| Section | What you can edit |
| --- | --- |
| Projects | Titles, summaries, case-study text, cover/gallery, category, status, order, drafts and publishing |
| Videos & CV | Project videos, supported video links and your PDF CV |
| Media library | Upload and reuse images, videos and PDFs |
| Enquiry inbox | Read contact enquiries and mark them read |
| Profile & settings | Name, professional title, introduction, About text, location, availability, email, social links, portrait, CV and the owner password (verified by an emailed 6-digit code) |

Click Save profile for profile edits. For an already published project, click
Save & publish changes. Draft projects can be saved without being made public.

## 6. Where to change the code

| Change | Source |
| --- | --- |
| Large homepage heading and section text | app/components/PortfolioExperience.tsx |
| Homepage colors, layout, spacing and responsive styles | app/portfolio.css |
| Header, footer and navigation | app/components/Chrome.tsx |
| 3D viewer buttons, labels and interactions | app/components/HeroScene.tsx |
| Procedural 3D objects, materials, lights and animation | lib/portfolio-scene.ts |
| Admin interface and profile/project forms | app/admin/workspace.tsx |
| Video/CV admin panels | app/admin/videos-cv.tsx and app/admin/video-fields.tsx |
| Backend endpoints and upload/contact validation | app/api/[...path]/route.ts |
| Owner authorization and content queries | lib/server.ts |
| Hosted sign-in integration | app/chatgpt-auth.ts |
| Database tables and queries | db/schema.ts and db/index.ts |
| Original seed projects/profile | lib/seed.ts |

Changing the initial seed content does not overwrite records that are already
in the database. Use the dashboard for existing content.

## 7. Hosting dependencies

The current backend expects these Cloudflare/runtime bindings:

| Name | Purpose |
| --- | --- |
| DB | Cloudflare D1 database |
| BUCKET | Cloudflare R2 uploaded media |
| ADMIN_EMAIL | Owner email authorized to use the dashboard and receive verification codes |
| ADMIN_PASSWORD | Seeds the owner password; rotating it on the host resets the stored password |
| RESEND_API_KEY | Resend API key used to send password verification codes |
| EMAIL_FROM | Optional sender for verification emails (defaults to onboarding@resend.dev) |

On current Sites hosting, ChatGPT sign-in and trusted identity headers are
provided by the platform. On another host, use an authentication integration
that verifies the owner securely. Client-supplied identity headers must not be
accepted as proof of identity from the public Internet.

Hostinger Node.js or another ordinary Node host needs a migration of the
Cloudflare Worker/D1/R2 integration and the platform-specific sign-in. This
export preserves the original application; it is not a Hostinger-converted build.

## 8. Checks

After source changes, use checks appropriate to those changes:

```sh
npx tsc --noEmit
npm run build
node scripts/tests/smoke.mjs
```

The smoke suite uses isolated, temporary D1/R2 bindings. It checks backend
authorization, draft privacy, project/profile persistence, contacts, uploads,
video seeking and CV behavior. It does not change the hosted portfolio data.
