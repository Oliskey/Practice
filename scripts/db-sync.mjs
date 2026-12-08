import { spawnSync } from "node:child_process";
if (!process.env.DATABASE_URL) {
  console.log("DATABASE_URL is not set; skipping Neon schema sync.");
  process.exit(0);
}
const command = process.platform === "win32" ? "npx.cmd" : "npx";
const result = spawnSync(command, ["prisma", "db", "push"], { stdio: "inherit", env: process.env });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
