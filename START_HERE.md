# Gani Wakzin XR Portfolio — version 3, full source with admin

This is the source for your latest published portfolio:
https://gani-wakzin-xr.effervescentapricot8.chatgpt.site/

Version: 3 (the dark/green redesign with Three.js 3D studies)
Commit: b7ec6d787250b8da6a138351ecca821487d66365
Exported: 29 December 2026, Africa/Lagos

## What is included

- The complete React/TypeScript portfolio and responsive styling.
- Interactive Three.js headset, car concept and miniature-world scenes.
- Complete admin dashboard: projects, videos, CV, media, enquiries and profile.
- Backend API routes, validation, owner authorization and upload handling.
- D1 database schema, SQL migrations and initial project/profile content.
- R2 storage integration and bundled vector artwork.
- Dependency lockfile, configuration, build scripts and backend smoke checks.

Open SETUP_AND_ADMIN.md next. The original README.md is included too.

## Source versus live data

This is a complete SOURCE CODE export. The live database contents (including
changes made through the dashboard), uploaded images/videos/CV files in R2,
runtime secrets, dependencies and Git credentials are separate and are not
included. Schema, migrations, seed content and bundled public assets are included.

The admin uses the portfolio owner's ChatGPT identity on the current Sites
hosting. It does not contain a universal username/password login. Running it
on another host requires configuring or adapting authentication, D1/R2
bindings and deployment. Uploading this ZIP to generic PHP/shared hosting
alone will not run the complete application.

## Verification

The export was checked against the saved version 3 Git commit, all original
tracked source files were verified byte-for-byte and ZIP integrity was checked.
The production build, TypeScript check and 44 backend integration checks passed
when version 3 was published. This export does not rerun those unchanged checks.
The QA browser had WebGL disabled, so its illustrated fallback and page layouts
were verified; actual WebGL visuals still require a WebGL-capable device.

This folder adds only these export materials to the original source:
START_HERE.md, SETUP_AND_ADMIN.md and .dev.vars.example.
