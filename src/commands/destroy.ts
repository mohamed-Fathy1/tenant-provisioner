import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { confirm } from "@inquirer/prompts";
import ora from "ora";
import chalk from "chalk";
import { log } from "../utils/logger.js";
import { readManifest } from "../utils/manifest.js";

export async function runDestroy(slug: string, options: { force?: boolean }): Promise<void> {
  const manifest = readManifest(slug);

  if (!manifest) {
    log.error(`No tenant found with slug: ${slug}`);
    process.exit(1);
  }

  const tenantProjectDir = path.resolve(process.cwd(), "tenants", slug, "project");

  console.log(chalk.bold.red(`\n  Destroying tenant: ${manifest.brandName} (${slug})\n`));
  console.log(`  Amplify Env: ${manifest.amplifyEnvName}`);
  console.log(`  Region: ${manifest.awsRegion}`);
  console.log("");

  if (!options.force) {
    const confirmed = await confirm({
      message: `Are you sure you want to destroy tenant "${slug}"? This will delete all AWS resources.`,
      default: false,
    });

    if (!confirmed) {
      log.info("Aborted.");
      return;
    }
  }

  // Try to remove the Amplify environment
  if (fs.existsSync(tenantProjectDir)) {
    const spinner = ora("Removing Amplify environment...").start();
    try {
      execSync(
        `amplify env remove ${manifest.amplifyEnvName} --yes`,
        {
          cwd: tenantProjectDir,
          stdio: "pipe",
          timeout: 600000,
          env: { ...process.env, AWS_CONFIG_FILE: "/dev/null" },
        }
      );
      spinner.succeed("Amplify environment removed");
    } catch (error: any) {
      spinner.fail("Failed to remove Amplify environment");
      const stderr = error.stderr?.toString() || error.message || String(error);
      log.error(stderr);
      log.warn("You may need to manually delete the CloudFormation stack from the AWS console.");
    }
  }

  // Clean up local tenant directory
  const tenantDir = path.resolve(process.cwd(), "tenants", slug);
  if (fs.existsSync(tenantDir)) {
    fs.rmSync(tenantDir, { recursive: true, force: true });
    log.success("Cleaned up local tenant files");
  }

  log.divider();
  console.log(chalk.bold.green(`\n  Tenant "${slug}" destroyed.\n`));
}
