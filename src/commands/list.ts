import chalk from "chalk";
import { log } from "../utils/logger.js";
import { listTenants, readManifest } from "../utils/manifest.js";

export function runList(): void {
  const tenants = listTenants();

  if (tenants.length === 0) {
    log.info("No tenants provisioned yet.");
    return;
  }

  console.log(chalk.bold(`\n  Provisioned Tenants (${tenants.length})\n`));

  for (const slug of tenants) {
    const manifest = readManifest(slug);
    if (!manifest) continue;

    const statusColor =
      manifest.status === "deployed"
        ? chalk.green
        : manifest.status === "failed"
          ? chalk.red
          : chalk.yellow;

    console.log(
      `  ${chalk.cyan(manifest.brandName.padEnd(20))} ` +
        `${chalk.gray(slug.padEnd(20))} ` +
        `${statusColor(manifest.status.padEnd(18))} ` +
        `${chalk.gray(manifest.provisionedAt.slice(0, 10))}`
    );
  }
  console.log("");
}
