#!/usr/bin/env node

import { Command } from "commander";
import { runProvision } from "./commands/provision.js";
import { runDestroy } from "./commands/destroy.js";
import { runList } from "./commands/list.js";

const program = new Command();

program
  .name("tenant-provisioner")
  .description("CLI tool for provisioning new tenant environments")
  .version("0.1.0");

program
  .command("provision")
  .description("Provision a new tenant environment (infra + configs + clone)")
  .option("--brand-name <name>", "Brand name")
  .option("--app-title <title>", "App title")
  .option("--primary-color <color>", "Primary color (hex)")
  .option("--aws-region <region>", "AWS region")
  .option("--aws-profile <profile>", "AWS CLI profile")
  .option("--web-domain <domain>", "Web domain")
  .option("--bundle-id <id>", "Mobile bundle identifier")
  .option("--apple-team-id <id>", "Apple Team ID")
  .option(
    "--source <path>",
    "Path to source project",
    "../loyalty-and-ordering-operating-frontend"
  )
  .option("--dry-run", "Preview what would happen without making changes")
  .option("--skip-infra", "Skip AWS infrastructure deployment, generate configs only")
  .option("--yes", "Non-interactive mode, use defaults for missing values")
  .action(async (opts) => {
    await runProvision({
      dryRun: opts.dryRun,
      skipInfra: opts.skipInfra,
      nonInteractive: opts.yes,
      inputOverrides: {
        brandName: opts.brandName,
        appTitle: opts.appTitle,
        primaryColor: opts.primaryColor,
        awsRegion: opts.awsRegion,
        awsProfile: opts.awsProfile,
        webDomain: opts.webDomain,
        bundleIdentifier: opts.bundleId,
        appleTeamId: opts.appleTeamId,
        sourceProjectPath: opts.source,
      },
    });
  });

program
  .command("list")
  .description("List all provisioned tenants")
  .action(() => {
    runList();
  });

program
  .command("destroy <slug>")
  .description("Destroy a tenant environment")
  .option("--force", "Skip confirmation prompt")
  .action(async (slug, opts) => {
    await runDestroy(slug, { force: opts.force });
  });

program
  .command("generate")
  .description("Generate config files only (no infra, uses mock outputs)")
  .option("--brand-name <name>", "Brand name")
  .option(
    "--source <path>",
    "Path to source project",
    "../loyalty-and-ordering-operating-frontend"
  )
  .action(async (opts) => {
    await runProvision({
      skipInfra: true,
      inputOverrides: {
        brandName: opts.brandName,
        sourceProjectPath: opts.source,
      },
    });
  });

program.parse();
