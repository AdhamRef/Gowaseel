// Production build into .next-e2e (never touches .next, which a running `next dev` uses).
// Types are checked separately (npm run typecheck); Next would also rewrite tsconfig.json
// to include the extra dist dir, so the file is restored afterwards.
import { readFileSync, writeFileSync } from "fs"
import { spawnSync } from "child_process"

const tsconfig = readFileSync("tsconfig.json", "utf8")
const r = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
  stdio: "inherit",
  env: { ...process.env, NEXT_DIST_DIR: process.env.NEXT_DIST_DIR || ".next-e2e", NEXT_SKIP_TYPECHECK: "1" },
})
writeFileSync("tsconfig.json", tsconfig)
process.exit(r.status ?? 1)
