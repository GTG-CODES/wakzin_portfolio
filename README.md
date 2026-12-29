# Gani Wakzin — XR portfolio

An XR developer portfolio with project case studies, an owner-only publishing dashboard, media uploads, and a contact inbox.

## Using the dashboard

Open `/admin` and sign in with the portfolio owner's ChatGPT account. No shared admin password is used.

- **Projects:** create a project, write its overview/challenge/approach/outcome, upload a cover and gallery, add a video, then save a draft or publish. Drafts are hidden from the public API and case study routes; the owner can preview them.
- **Videos & CV:** select a project, upload up to six MP4 / WebM clips or paste YouTube / Vimeo links, name and reorder them, then save. Videos from published projects appear in the homepage showcase and on their case study. Upload a PDF CV and click **Save CV** to add CV links to the header, introduction, and About section.
- **Media library:** upload JPG, PNG, WebP, GIF, MP4, WebM, or PDF files (up to 50 MB). Copy a file link to reuse it in the editor. Files used by projects or the profile cannot be deleted until unlinked.
- **Enquiry inbox:** read contact form submissions, mark them as read, and reply using your email app. Email notifications are not configured.
- **Profile & settings:** edit your name, professional title, introduction, About text, location, availability, email, and social links. Upload a portrait and PDF CV to display them on the portfolio.

The hero includes a lightweight CSS 3D scene with pointer parallax, drag and keyboard controls, reset, and pause. It respects reduced-motion preferences.

The four initial case studies use supplied project history. Their vector cover illustrations are clearly labelled as concept visuals. Replace these with authentic project screenshots and review the copy before sharing with employers. Uploading a new cover removes the concept flag; keep or re-enable it when uploading an illustration.

Site audience is controlled by the hosting platform, separately from project visibility. The initial deployment is owner-private. Set the Site audience to public when ready to share it. The admin APIs continue to require the owner's verified identity when the portfolio is public.

## Architecture

- Vinext / React, deployed as a Cloudflare Worker.
- D1 (`DB`) stores projects, profile settings, enquiries, and upload metadata.
- R2 (`BUCKET`) stores uploaded files.
- Hosted ChatGPT sign-in supplies trusted identity. `ADMIN_EMAIL`, configured as a runtime secret, restricts every admin page and mutation to the owner.
- Server validation, same-origin mutation checks, file signature checks, contact form throttling, and a honeypot protect input paths.

## Development & verification

Use the Sites setup, preview, build, and publication helpers for this checkout. `.openai/hosting.json` declares deployment identity and storage bindings. Runtime credentials and local D1/R2 contents must stay untracked.

```sh
npm run db:generate
npx tsc --noEmit
npm run build
node scripts/tests/smoke.mjs
```

Generate migrations only after schema changes. Apply new migrations to the local preview database according to the starter workflow. Publishing applies hosted migrations separately. Seed content is inserted only once by a database marker and never reinserted after an owner deletes a project.

The smoke suite runs the built Worker against isolated, ephemeral D1/R2 bindings. It checks owner authorization, anonymous and cross-origin write rejection, draft privacy, publishing, URL validation, contact persistence, file validation, media retrieval, referenced-file protection, profile persistence, multiple project videos, and PDF CV display. It does not modify the hosted database.

## Interactive portfolio redesign

The public portfolio uses `app/components/PortfolioExperience.tsx` and the scoped
`app/portfolio.css` theme. Existing project, profile, video, contact and owner
dashboard APIs remain connected to the same D1 and R2 bindings.

`HeroScene.tsx` lazy-loads the Three.js renderer in `lib/portfolio-scene.ts`.
Three original procedural studies (headset, car showroom concept and miniature
world) can be rotated by dragging or with the arrow keys. Home resets the view.
The scene includes pause/reset controls, respects reduced-motion preferences,
limits rendering resolution and stops rendering offscreen or in hidden tabs.
Devices without a working WebGL2 context receive the existing illustrated
headset fallback. The studies are labelled as illustrative concepts.

The redesign takes its broad dark/green portfolio direction from the supplied
Bernard Masika reference; it does not reuse that site's personal copy or assets.
