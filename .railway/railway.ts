import {
  defineRailway,
  github,
  preserve,
  project,
  service,
  volume,
} from "railway/iac";

// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "wakzin-portfolio";

export default defineRailway(() => {
  const data = volume("wakzin-portfolio-volume", {
    sizeMB: 50000,
    region: "sfo",
  });

  const web = service("wakzin-portfolio", {
    source: github("GTG-CODES/wakzin_portfolio", { branch: "main" }),
    build:
      "npm ci --include=dev --include=optional --no-audit --no-fund && npm run build",
    start: "node scripts/railway-start.mjs",
    healthcheck: "/api/projects",
    healthcheckTimeout: 120,
    // D1 and R2 emulated storage (SQLite) lives on this volume.
    volumeMounts: { "/data": data },
    env: {
      ADMIN_EMAIL: preserve(),
      ADMIN_PASSWORD: preserve(),
    },
  });

  return project("Wakzin Portfolio", { resources: [data, web] });
});
