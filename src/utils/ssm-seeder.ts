import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { TenantConfig } from "../types/tenant.js";
import { log } from "./logger.js";

/**
 * Reads Lambda env var values from the source env's team-provider-info.json
 * and creates SSM parameters for the new env so `amplify push --yes` can proceed.
 */
export function seedSsmParameters(
  projectDir: string,
  tenant: TenantConfig,
  amplifyAppId: string
): void {
  const teamProviderPath = path.join(projectDir, "amplify", "team-provider-info.json");
  if (!fs.existsSync(teamProviderPath)) {
    log.warn("team-provider-info.json not found, skipping SSM seeding");
    return;
  }

  const teamProvider = JSON.parse(fs.readFileSync(teamProviderPath, "utf-8"));

  // Find source env (first one that has categories.function)
  const sourceEnvName = Object.keys(teamProvider).find(
    (key) => key !== tenant.tenantSlug && teamProvider[key]?.categories?.function
  );

  if (!sourceEnvName) {
    log.warn("No source env found for SSM seeding");
    return;
  }

  const sourceConfig = teamProvider[sourceEnvName];
  const functions = sourceConfig.categories?.function || {};

  // Map of SSM parameter name → value
  // Amplify SSM path: /amplify/{appId}/{envName}/AMPLIFY_function_{fnName}_{paramKey}
  const params: Record<string, string> = {};

  for (const [fnName, fnConfig] of Object.entries(functions)) {
    const config = fnConfig as Record<string, string>;
    for (const [key, value] of Object.entries(config)) {
      // Skip deployment artifacts — Amplify generates these
      if (key === "deploymentBucketName" || key === "s3Key") continue;

      // Replace source env name in values (e.g., table names ending with -garnell → -sushihouse)
      let adjustedValue = value;
      if (typeof adjustedValue === "string" && adjustedValue.includes(`-${sourceEnvName}`)) {
        adjustedValue = adjustedValue.replace(
          new RegExp(`-${sourceEnvName}`, "g"),
          `-${tenant.tenantSlug}`
        );
      }

      const ssmPath = `/amplify/${amplifyAppId}/${tenant.tenantSlug}/AMPLIFY_function_${fnName}_${key}`;
      // Amplify wraps SSM values in JSON quotes
      params[ssmPath] = JSON.stringify(adjustedValue);
    }
  }

  log.info(`Seeding ${Object.keys(params).length} SSM parameters...`);

  // Write in batches (SSM PutParameter is one at a time)
  let count = 0;
  for (const [paramName, paramValue] of Object.entries(params)) {
    try {
      execSync(
        `aws ssm put-parameter --name '${paramName}' --value '${paramValue.replace(/'/g, "'\\''")}' --type String --overwrite --region ${tenant.awsRegion}`,
        { stdio: "pipe", timeout: 10000 }
      );
      count++;
    } catch (error: any) {
      log.warn(`Failed to set ${paramName}: ${error.stderr?.toString().slice(0, 100) || ""}`);
    }
  }

  log.success(`Seeded ${count}/${Object.keys(params).length} SSM parameters`);
}
