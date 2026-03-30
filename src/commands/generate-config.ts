import fs from "node:fs";
import path from "node:path";
import type { TenantConfig, AmplifyOutputs } from "../types/tenant.js";
import {
  generateAmplifyConfig,
  generateThemeConfig,
  generateAppJson,
  generateEasJson,
  generateEnumsConfig,
  generateVercelConfig,
} from "../generators/index.js";
import { log } from "../utils/logger.js";

export interface GenerateResult {
  outputDir: string;
  files: string[];
}

export function generateFrontendConfigs(
  tenant: TenantConfig,
  outputs: AmplifyOutputs,
  outputDir?: string
): GenerateResult {
  const dir = outputDir ?? path.resolve(process.cwd(), "tenants", tenant.tenantSlug);
  fs.mkdirSync(dir, { recursive: true });

  const files: { name: string; content: string }[] = [
    {
      name: "amplifyconfiguration.json",
      content: generateAmplifyConfig(tenant, outputs),
    },
    {
      name: "themeConfig.ts",
      content: generateThemeConfig(tenant, outputs),
    },
    {
      name: "app.json",
      content: generateAppJson(tenant),
    },
    {
      name: "eas.json",
      content: generateEasJson(tenant),
    },
    {
      name: "enums.ts",
      content: generateEnumsConfig(outputs),
    },
    {
      name: "vercel.json",
      content: generateVercelConfig(),
    },
  ];

  const writtenFiles: string[] = [];
  for (const file of files) {
    const filePath = path.join(dir, file.name);
    fs.writeFileSync(filePath, file.content);
    writtenFiles.push(filePath);
    log.success(`Generated ${file.name}`);
  }

  return { outputDir: dir, files: writtenFiles };
}
