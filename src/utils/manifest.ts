import fs from "node:fs";
import path from "node:path";
import type { TenantManifest } from "../types/tenant.js";

function getTenantDir(slug: string): string {
  return path.resolve(process.cwd(), "tenants", slug);
}

export function writeManifest(manifest: TenantManifest): void {
  const dir = getTenantDir(manifest.tenantSlug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, "manifest.json"),
    JSON.stringify(manifest, null, 2)
  );
}

export function readManifest(slug: string): TenantManifest | null {
  const file = path.join(getTenantDir(slug), "manifest.json");
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

export function listTenants(): string[] {
  const dir = path.resolve(process.cwd(), "tenants");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((d) => {
    return fs.existsSync(path.join(dir, d, "manifest.json"));
  });
}
