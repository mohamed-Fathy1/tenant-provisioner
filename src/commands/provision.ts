import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import ora from "ora";
import chalk from "chalk";
import type { TenantConfig, TenantInput, AmplifyOutputs, TenantManifest } from "../types/tenant.js";
import { TenantInputSchema } from "../types/tenant.js";
import { collectInputs } from "../prompts/collect-inputs.js";
import { generateFrontendConfigs } from "./generate-config.js";
import { toSlug, toBundleId } from "../utils/naming.js";
import { log } from "../utils/logger.js";
import { writeManifest } from "../utils/manifest.js";
import { seedSsmParameters } from "../utils/ssm-seeder.js";

function resolveConfig(input: TenantInput): TenantConfig {
  const tenantSlug = toSlug(input.brandName);
  return {
    ...input,
    tenantSlug,
    appTitle: input.appTitle ?? input.brandName,
    bundleIdentifier: input.bundleIdentifier ?? toBundleId(input.brandName),
    webDomain: input.webDomain ?? `${tenantSlug}.vercel.app`,
  };
}

export async function runProvision(options: {
  dryRun?: boolean;
  skipInfra?: boolean;
  nonInteractive?: boolean;
  inputOverrides?: Partial<TenantInput>;
}): Promise<void> {
  const totalSteps = options.skipInfra ? 4 : 8;

  log.divider();
  console.log(chalk.bold("\n  Tenant Provisioner (Amplify)\n"));
  log.divider();

  // ─── Step 1: Collect inputs ────────────────────────────────
  log.step(1, totalSteps, "Collecting tenant configuration...");

  const nonInteractive = options.nonInteractive || options.dryRun || options.skipInfra || false;
  const rawInput = await collectInputs(options.inputOverrides, nonInteractive);

  const validated = TenantInputSchema.parse(rawInput);
  const tenant = resolveConfig(validated);

  console.log("\n  Tenant configuration:");
  console.log(`    Brand:      ${chalk.cyan(tenant.brandName)}`);
  console.log(`    Slug:       ${chalk.cyan(tenant.tenantSlug)}`);
  console.log(`    Amplify Env:${chalk.cyan(tenant.tenantSlug)}`);
  console.log(`    Domain:     ${chalk.cyan(tenant.webDomain)}`);
  console.log(`    Bundle:     ${chalk.cyan(tenant.bundleIdentifier)}`);
  console.log(`    Region:     ${chalk.cyan(tenant.awsRegion)}`);
  console.log("");

  // ─── Step 2: Clone source project ─────────────────────────
  log.step(2, totalSteps, "Cloning source project...");

  const tenantProjectDir = path.resolve(
    process.cwd(),
    "tenants",
    tenant.tenantSlug,
    "project"
  );

  if (options.dryRun) {
    log.warn(`[DRY RUN] Would clone ${tenant.sourceProjectPath} → ${tenantProjectDir}`);
  } else {
    const sourcePath = path.resolve(tenant.sourceProjectPath);
    if (!fs.existsSync(sourcePath)) {
      log.error(`Source project not found at: ${sourcePath}`);
      process.exit(1);
    }

    fs.mkdirSync(tenantProjectDir, { recursive: true });

    const spinner = ora("Copying project files...").start();
    try {
      execSync(
        `rsync -a --exclude='node_modules' --exclude='.git' --exclude='dist' --exclude='build' --exclude='.expo' --exclude='android/app/build' --exclude='ios/Pods' --exclude='amplify/#current-cloud-backend' "${sourcePath}/" "${tenantProjectDir}/"`,
        { stdio: "pipe" }
      );
      spinner.succeed("Project cloned successfully");
    } catch {
      // Fallback to cp
      try {
        execSync(`cp -R "${sourcePath}/" "${tenantProjectDir}/"`, { stdio: "pipe" });
        log.success("Project cloned with cp fallback");
      } catch {
        log.error("Failed to clone project. Check the source path.");
        process.exit(1);
      }
    }
  }

  // ─── Step 3: Amplify init + push ──────────────────────────
  let amplifyOutputs: AmplifyOutputs;

  if (options.skipInfra) {
    log.step(3, totalSteps, "Skipping infrastructure (--skip-infra)...");
    amplifyOutputs = getMockOutputs(tenant);
    log.warn("Using mock Amplify outputs for config generation");
  } else if (options.dryRun) {
    log.step(3, totalSteps, "Infrastructure deployment (dry run)...");
    log.warn("[DRY RUN] Would run:");
    log.warn(`  cd ${tenantProjectDir}`);
    log.warn(`  amplify init --envName ${tenant.tenantSlug} --yes`);
    log.warn(`  amplify push --yes`);
    amplifyOutputs = getMockOutputs(tenant);
  } else {
    log.step(3, totalSteps, "Initializing Amplify environment...");

    // Clean up existing amplify local state so `init` treats this as a new env
    const amplifyDir = path.join(tenantProjectDir, "amplify");
    const currentCloudBackend = path.join(amplifyDir, "#current-cloud-backend");
    if (fs.existsSync(currentCloudBackend)) {
      fs.rmSync(currentCloudBackend, { recursive: true, force: true });
    }

    // Remove local env references so amplify doesn't try to use the old env
    const localEnvFile = path.join(amplifyDir, ".config", "local-env-info.json");
    if (fs.existsSync(localEnvFile)) fs.unlinkSync(localEnvFile);
    const localAwsFile = path.join(amplifyDir, ".config", "local-aws-info.json");
    if (fs.existsSync(localAwsFile)) fs.unlinkSync(localAwsFile);

    // Read social auth params from source env BEFORE modifying team-provider-info
    const sourceAuthParams = getSourceAuthParams(tenantProjectDir);

    // Build the --categories payload for headless auth
    const categoriesPayload = JSON.stringify({
      auth: sourceAuthParams,
    });

    let spinner = ora("Running amplify init (creating new environment)...").start();
    try {
      execSync(
        `amplify init --envName ${tenant.tenantSlug} --categories '${categoriesPayload}' --yes`,
        {
          cwd: tenantProjectDir,
          stdio: "pipe",
          timeout: 300000,
        }
      );
      spinner.succeed("Amplify environment initialized");
    } catch (error: any) {
      spinner.fail("Amplify init failed");
      const stderr = error.stderr?.toString() || error.stdout?.toString() || error.message || String(error);
      log.error(stderr.slice(-500));
      process.exit(1);
    }

    // Seed SSM parameters (Lambda env vars) from source env
    log.step(4, totalSteps, "Seeding Lambda environment variables...");
    seedSsmParameters(tenantProjectDir, tenant, "d3thcf3sd9xp6t");

    // Step 5: amplify push
    log.step(5, totalSteps, "Deploying infrastructure with amplify push...");
    spinner = ora("Running amplify push (this may take 10-20 minutes)...").start();
    try {
      execSync(
        `amplify push --yes`,
        {
          cwd: tenantProjectDir,
          stdio: "pipe",
          timeout: 1200000, // 20 min
        }
      );
      spinner.succeed("Infrastructure deployed via Amplify");
    } catch (error: any) {
      spinner.fail("Amplify push failed");
      const stderr = error.stderr?.toString() || error.message || String(error);
      log.error(stderr);
      process.exit(1);
    }

    // Read the generated amplify config to extract outputs
    amplifyOutputs = readAmplifyOutputs(tenantProjectDir, tenant);
  }

  // ─── Generate frontend config files ─────────────────────────
  const configStep = options.skipInfra ? 3 : 6;
  log.step(configStep, totalSteps, "Generating frontend configuration files...");

  const configOutputDir = path.resolve(process.cwd(), "tenants", tenant.tenantSlug);
  const { files } = generateFrontendConfigs(tenant, amplifyOutputs, configOutputDir);

  // ─── Inject configs into cloned project ────────────────────
  if (!options.dryRun) {
    const injectStep = options.skipInfra ? 4 : 7;
    log.step(injectStep, totalSteps, "Injecting configs into project...");

    const configMappings = [
      // amplifyconfiguration.json is NOT injected here — amplify push already generates it
      { src: "themeConfig.ts", dest: "packages/menu/themeConfig.ts" },
      { src: "app.json", dest: "app.json" },
      { src: "eas.json", dest: "eas.json" },
      { src: "enums.ts", dest: "packages/constants/enums.ts" },
      { src: "vercel.json", dest: "vercel.json" },
    ];

    // Only inject amplifyconfiguration.json if we didn't run amplify push (skip-infra mode)
    if (options.skipInfra) {
      configMappings.unshift({
        src: "amplifyconfiguration.json",
        dest: "src/amplifyconfiguration.json",
      });
    }

    for (const mapping of configMappings) {
      const srcFile = path.join(configOutputDir, mapping.src);
      const destFile = path.join(tenantProjectDir, mapping.dest);
      if (fs.existsSync(srcFile)) {
        fs.mkdirSync(path.dirname(destFile), { recursive: true });
        fs.copyFileSync(srcFile, destFile);
        log.success(`Injected ${mapping.src} → ${mapping.dest}`);
      }
    }
  }

  // ─── Write manifest ───────────────────────────────────────
  const manifest: TenantManifest = {
    tenantSlug: tenant.tenantSlug,
    brandName: tenant.brandName,
    provisionedAt: new Date().toISOString(),
    amplifyEnvName: tenant.tenantSlug,
    awsRegion: tenant.awsRegion,
    amplifyOutputs: options.dryRun ? null : amplifyOutputs,
    configFiles: files,
    vercelProjectUrl: null,
    status: options.skipInfra
      ? "configs-generated"
      : options.dryRun
        ? "pending"
        : "infra-deployed",
    manualSteps: getManualSteps(tenant, options.skipInfra || false),
  };

  writeManifest(manifest);

  // ─── Summary ───────────────────────────────────────────────
  log.divider();
  console.log(chalk.bold.green("\n  Provisioning complete!\n"));
  console.log(`  Tenant:      ${chalk.cyan(tenant.brandName)} (${tenant.tenantSlug})`);
  console.log(`  Amplify Env: ${chalk.cyan(tenant.tenantSlug)}`);
  console.log(`  Status:      ${chalk.yellow(manifest.status)}`);
  console.log(`  Output:      ${chalk.gray(configOutputDir)}`);
  console.log("");
  console.log(chalk.bold("  Generated files:"));
  for (const f of files) {
    console.log(`    ${chalk.gray("•")} ${path.basename(f)}`);
  }
  console.log("");
  if (manifest.manualSteps.length > 0) {
    console.log(chalk.bold("  Remaining steps:"));
    for (const step of manifest.manualSteps) {
      console.log(`    ${chalk.yellow("○")} ${step}`);
    }
    console.log("");
  }
  log.divider();
}

function readAmplifyOutputs(projectDir: string, tenant: TenantConfig): AmplifyOutputs {
  // Amplify generates src/amplifyconfiguration.json (or src/aws-exports.js) after push
  const configPath = path.join(projectDir, "src", "amplifyconfiguration.json");
  const exportsPath = path.join(projectDir, "src", "aws-exports.js");

  let config: any;

  if (fs.existsSync(configPath)) {
    config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
  } else if (fs.existsSync(exportsPath)) {
    // Parse aws-exports.js — it's a CommonJS module with `export default { ... }`
    const content = fs.readFileSync(exportsPath, "utf-8");
    const match = content.match(/=\s*({[\s\S]*?});/);
    if (match) {
      config = JSON.parse(match[1]);
    }
  }

  if (!config) {
    log.warn("Could not read Amplify outputs — using mock values for config generation");
    return getMockOutputs(tenant);
  }

  const adminEndpoint = config.aws_cloud_logic_custom?.find(
    (api: any) => api.name === "AdminQueries"
  )?.endpoint || "";
  const whatsappEndpoint = config.aws_cloud_logic_custom?.find(
    (api: any) => api.name === "whatsappApi"
  )?.endpoint || "";

  // Read team-provider-info.json for Lambda names
  const teamProviderPath = path.join(projectDir, "amplify", "team-provider-info.json");
  let lambdaNames = { callCenter: "drvCallCenterOperations", user: "drvUserOperations" };
  if (fs.existsSync(teamProviderPath)) {
    const teamProvider = JSON.parse(fs.readFileSync(teamProviderPath, "utf-8"));
    const envConfig = teamProvider[tenant.tenantSlug];
    if (envConfig?.categories?.function) {
      const funcs = Object.keys(envConfig.categories.function);
      const ccFunc = funcs.find((f) => f.toLowerCase().includes("callcenteroperation") && f.startsWith("drv"));
      const userFunc = funcs.find((f) => f.toLowerCase().includes("useroperation") && f.startsWith("drv"));
      if (ccFunc) lambdaNames.callCenter = ccFunc;
      if (userFunc) lambdaNames.user = userFunc;
    }
  }

  return {
    appSyncEndpoint: config.aws_appsync_graphqlEndpoint || "",
    appSyncApiKey: config.aws_appsync_apiKey || "",
    cognitoUserPoolId: config.aws_user_pools_id || "",
    cognitoUserPoolClientId: config.aws_user_pools_web_client_id || "",
    cognitoIdentityPoolId: config.aws_cognito_identity_pool_id || "",
    cognitoOAuthDomain: config.oauth?.domain || "",
    s3BucketName: config.aws_user_files_s3_bucket || "",
    s3BucketUrl: `https://${config.aws_user_files_s3_bucket}.s3.${tenant.awsRegion}.amazonaws.com/public`,
    adminQueriesEndpoint: adminEndpoint,
    whatsappApiEndpoint: whatsappEndpoint,
    callCenterLambdaName: lambdaNames.callCenter,
    userLambdaName: lambdaNames.user,
    callCenterLambdaUrl: "", // Lambda URL needs to be fetched from AWS after deploy
  };
}

function getMockOutputs(tenant: TenantConfig): AmplifyOutputs {
  const slug = tenant.tenantSlug;
  const region = tenant.awsRegion;
  return {
    appSyncEndpoint: `https://XXXXXXXXXX.appsync-api.${region}.amazonaws.com/graphql`,
    appSyncApiKey: "da2-XXXXXXXXXXXXXXXXXXXXXXXXXXX",
    cognitoUserPoolId: `${region}_XXXXXXXXX`,
    cognitoUserPoolClientId: "XXXXXXXXXXXXXXXXXXXXXXXXXX",
    cognitoIdentityPoolId: `${region}:00000000-0000-0000-0000-000000000000`,
    cognitoOAuthDomain: `tenant-${slug}.auth.${region}.amazoncognito.com`,
    s3BucketName: `tenant-assets-${slug}`,
    s3BucketUrl: `https://tenant-assets-${slug}.s3.${region}.amazonaws.com/public`,
    adminQueriesEndpoint: `https://XXXXXXXXXX.execute-api.${region}.amazonaws.com/${slug}`,
    whatsappApiEndpoint: "",
    callCenterLambdaName: `drvCallCenterOperations`,
    userLambdaName: `drvUserOperations`,
    callCenterLambdaUrl: `https://XXXXXXXXXX.lambda-url.${region}.on.aws/`,
  };
}

function getManualSteps(tenant: TenantConfig, skippedInfra: boolean): string[] {
  const steps: string[] = [];

  if (skippedInfra) {
    steps.push(
      `Run 'amplify init' in tenants/${tenant.tenantSlug}/project/ to create the Amplify environment`,
      `Run 'amplify push --yes' to deploy all infrastructure`
    );
  }

  steps.push(
    `Upload brand assets (logo, splash) to the S3 bucket`,
    "Configure social login providers (Facebook, Google, Apple) in Cognito console",
    "Set up payment gateway credentials (Paymob) in Lambda env vars",
    "Update MySQL connection details if using a separate database",
    `Create Vercel project and deploy from: tenants/${tenant.tenantSlug}/project/apps/web`,
    "Run 'eas init' to generate EAS project ID, then update app.json",
    "Build mobile apps: eas build --platform all --profile production",
    "Submit to App Store Connect and Google Play Console",
    "Seed initial data (Account, Concepts, Categories) via admin tools"
  );

  return steps;
}

/**
 * Read social auth params from the source env in team-provider-info.json.
 * These are required by Amplify's headless mode for auth initialization.
 */
function getSourceAuthParams(projectDir: string): Record<string, string> {
  const teamProviderPath = path.join(projectDir, "amplify", "team-provider-info.json");
  const defaults: Record<string, string> = {
    googleClientId: "placeholder",
    appleAppId: "placeholder",
    facebookAppIdUserPool: "placeholder",
    facebookAppSecretUserPool: "placeholder",
    googleAppIdUserPool: "placeholder",
    googleAppSecretUserPool: "placeholder",
  };

  if (!fs.existsSync(teamProviderPath)) return defaults;

  const teamProvider = JSON.parse(fs.readFileSync(teamProviderPath, "utf-8"));
  const sourceEnvName = Object.keys(teamProvider)[0];
  if (!sourceEnvName) return defaults;

  const authCategory = teamProvider[sourceEnvName]?.categories?.auth;
  if (!authCategory) return defaults;

  // Get the first auth resource's params
  const authResourceName = Object.keys(authCategory)[0];
  if (!authResourceName) return defaults;

  const authParams = authCategory[authResourceName];

  return {
    googleClientId: authParams.googleClientId || defaults.googleClientId,
    appleAppId: authParams.appleAppId || defaults.appleAppId,
    facebookAppIdUserPool: authParams.facebookAppId || defaults.facebookAppIdUserPool,
    facebookAppSecretUserPool: authParams.facebookAppSecret || defaults.facebookAppSecretUserPool,
    googleAppIdUserPool: authParams.googleClientId || defaults.googleAppIdUserPool,
    googleAppSecretUserPool: authParams.googleAppSecret || defaults.googleAppSecretUserPool,
  };
}

/**
 * Seed team-provider-info.json with a new env entry cloned from the source env.
 * This provides the social auth params (facebookAppId, googleClientId, etc.)
 * that Amplify's headless mode requires.
 */
function seedTeamProviderInfo(projectDir: string, tenant: TenantConfig): void {
  const teamProviderPath = path.join(projectDir, "amplify", "team-provider-info.json");
  if (!fs.existsSync(teamProviderPath)) return;

  const teamProvider = JSON.parse(fs.readFileSync(teamProviderPath, "utf-8"));

  // Find the source environment (first available env)
  const sourceEnvName = Object.keys(teamProvider)[0];
  if (!sourceEnvName || teamProvider[tenant.tenantSlug]) return;

  // Deep clone the source env config
  const sourceConfig = JSON.parse(JSON.stringify(teamProvider[sourceEnvName]));

  // Clear the deployment-specific values that Amplify will regenerate
  // Keep the category params (auth social IDs, function env vars, etc.)
  delete sourceConfig.awscloudformation;

  teamProvider[tenant.tenantSlug] = sourceConfig;
  fs.writeFileSync(teamProviderPath, JSON.stringify(teamProvider, null, 2));
}
