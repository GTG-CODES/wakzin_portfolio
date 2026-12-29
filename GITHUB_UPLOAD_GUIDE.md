# Upload your portfolio to GitHub

Repository: https://github.com/GTG-CODES/wakzin_portfolio
Source: latest published portfolio, version 3
Source commit: b7ec6d787250b8da6a138351ecca821487d66365

## Start with the extracted files

1. Download this ZIP and extract it on your computer.
2. Open the extracted folder. You should see package.json, README.md, and
   folders including app, components, public and lib directly inside it.
3. Upload these extracted files/folders. GitHub does not unpack a ZIP into
   source files for you when you upload the ZIP as an ordinary file.

## Show the hidden configuration files on your Mac

In Finder, open the extracted project folder and press Command + Shift + .
(period) to show hidden entries before selecting files. Include these entries:

- .gitignore
- .npmrc
- .openai (contains hosting.json)
- .dev.vars.example (a local-development example, not a live secret)

## Upload in two batches

GitHub's browser uploader supports up to 100 files at a time. This archive
contains 148 files, so use these two batches from the repository root.

### Batch 1: components folder (62 files)

1. Sign in to GitHub as GTG-CODES, or an account with write permission.
2. Open the repository above. If it is empty, choose the link to upload an
   existing file. Otherwise select Add file, then Upload files.
3. Drag the entire components folder from Finder into the upload area.
   Dragging a folder preserves its nested paths.
4. Enter a commit message such as Add interface components, then save the
   commit using the button displayed by GitHub. For a new empty repository,
   committing to main initializes the branch.

### Batch 2: everything else (86 files, including this guide)

1. Return to the ROOT of the repository, not inside its components folder.
2. Choose Add file, then Upload files again.
3. In the extracted local project folder, select all remaining files and
   folders EXCEPT components. Include the hidden entries listed above.
4. Drag that selection into GitHub and save the commit, for example
   Add portfolio, 3D scenes, admin and backend.

If GitHub asks for a proposed branch/pull request because of repository rules,
complete that flow to get the files onto main.

## Check the result

The repository root should contain package.json and folders such as app,
components, lib, public, db, drizzle, scripts and worker. Do not put an extra
outer project folder around these files.

Check that these files are present:

- app/admin/workspace.tsx (admin dashboard)
- app/api/[...path]/route.ts (backend endpoints)
- app/components/PortfolioExperience.tsx (latest homepage)
- app/components/HeroScene.tsx (interactive 3D viewer)
- lib/portfolio-scene.ts (Three.js scenes)
- app/portfolio.css (redesign styling)
- .openai/hosting.json (existing Sites hosting configuration)

## What is included

The complete website and admin source, backend APIs, database schema and
migrations, initial content, bundled artwork, dependency lockfile, tests and
setup notes are included. Read START_HERE.md and SETUP_AND_ADMIN.md for
development and admin access.

Runtime secrets, live D1 records and uploaded R2 media are separate from
source code. This is the original Cloudflare/Sites application; uploading
source to GitHub does not itself deploy it or convert it for another host.

## Official upload instructions

https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository
