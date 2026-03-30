# Tenant Provisioner

A command-line tool that automates the process of setting up new tenant environments for the **Anyware Loyalty & Ordering** platform. Instead of manually creating AWS resources, copying configuration files, and wiring everything together for each new client (tenant), this tool does it all in one command.

---

## Table of Contents

- [What Problem Does This Solve?](#what-problem-does-this-solve)
- [How It Works (The Big Picture)](#how-it-works-the-big-picture)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
  - [Installation](#installation)
  - [Your First Tenant (Dry Run)](#your-first-tenant-dry-run)
  - [Provisioning a Real Tenant](#provisioning-a-real-tenant)
- [CLI Commands](#cli-commands)
  - [provision](#provision)
  - [generate](#generate)
  - [list](#list)
  - [destroy](#destroy)
- [Project Structure](#project-structure)
- [Understanding Each Component](#understanding-each-component)
  - [Entry Point (`src/index.ts`)](#entry-point-srcindexts)
  - [Types and Schemas (`src/types/tenant.ts`)](#types-and-schemas-srctypestenantts)
  - [Interactive Prompts (`src/prompts/collect-inputs.ts`)](#interactive-prompts-srcpromptscollect-inputsts)
  - [Commands](#commands)
  - [Generators](#generators)
  - [Utilities](#utilities)
- [The Provisioning Pipeline Step by Step](#the-provisioning-pipeline-step-by-step)
- [What Gets Created for Each Tenant](#what-gets-created-for-each-tenant)
- [Contributing](#contributing)
  - [Development Setup](#development-setup)
  - [Where to Start Reading the Code](#where-to-start-reading-the-code)
  - [Adding a New Generator](#adding-a-new-generator)
  - [Adding a New CLI Option](#adding-a-new-cli-option)
  - [Code Style](#code-style)

---

## What Problem Does This Solve?

The Anyware platform is a **multi-tenant** application -- meaning the same app codebase serves multiple different restaurant/brand clients, each with their own branding, AWS backend, domain, and mobile app listing. Setting up a new tenant manually involves:

1. Cloning the frontend project
2. Creating a new AWS Amplify environment (which provisions Cognito, AppSync, S3, Lambda, and more)
3. Copying and adjusting Lambda environment variables
4. Generating 6+ configuration files with tenant-specific values (API endpoints, colors, bundle IDs, etc.)
5. Placing those config files in the correct locations within the project
6. Keeping track of what was provisioned and what manual steps remain

This tool automates all of that into a single `provision` command.

---

## How It Works (The Big Picture)

```
You run: npx tsx src/index.ts provision

The tool then:
1. Asks you questions (brand name, colors, AWS region, etc.)
2. Validates your answers
3. Clones the source project into tenants/{brand-slug}/project/
4. Creates a new AWS Amplify environment in that clone
5. Copies Lambda environment variables from the source to the new environment
6. Deploys all AWS infrastructure (Cognito, AppSync, S3, Lambdas)
7. Reads the deployed resource IDs and endpoints
8. Generates 6 configuration files with those values baked in
9. Copies those configs into the right places in the cloned project
10. Saves a manifest file tracking everything that was done
11. Tells you what manual steps are left (upload assets, deploy to Vercel, build mobile apps)
```

---

## Prerequisites

Before using this tool, make sure you have:

- **Node.js** (v18 or later) -- [Download here](https://nodejs.org/)
- **AWS CLI** -- configured with credentials that have access to your AWS account
  ```bash
  aws configure
  ```
- **AWS Amplify CLI** -- installed globally
  ```bash
  npm install -g @aws-amplify/cli
  ```
- **The source project** -- the loyalty-and-ordering frontend repo must be cloned locally (by default the tool looks for it at `../loyalty-and-ordering-operating-frontend`)

---

## Getting Started

### Installation

```bash
# Clone this repository
git clone <your-repo-url>
cd tenant-provisioner

# Install dependencies
npm install
```

### Your First Tenant (Dry Run)

The safest way to try the tool is with `--dry-run`, which shows you what *would* happen without actually creating any AWS resources or copying files:

```bash
npm run provision -- --dry-run --brand-name "My Restaurant"
```

This will:
- Show you the resolved configuration (slug, bundle ID, domain, etc.)
- Generate config files using mock/placeholder AWS values
- Write a manifest with status `pending`
- Skip all AWS operations and file copying

### Provisioning a Real Tenant

When you're ready to create a real tenant with actual AWS infrastructure:

```bash
# Interactive mode -- the tool will ask you questions
npm run provision

# Or pass everything as flags for non-interactive mode
npm run provision -- \
  --brand-name "Sushi House" \
  --primary-color "#E63946" \
  --aws-region us-east-2 \
  --yes
```

The `--yes` flag enables non-interactive mode, using sensible defaults for anything you don't explicitly provide.

---

## CLI Commands

### provision

The main command. Creates a full tenant environment: clones the project, deploys AWS infrastructure, generates configs, and injects them into the project.

```bash
npx tsx src/index.ts provision [options]
```

| Option | Description | Default |
|---|---|---|
| `--brand-name <name>` | The brand/restaurant name (e.g., "Garnell") | *(asked interactively)* |
| `--app-title <title>` | Title shown in app stores | Same as brand name |
| `--primary-color <hex>` | Brand color in hex (e.g., `#FF5733`) | `#000000` |
| `--aws-region <region>` | AWS region for all resources | `us-east-2` |
| `--aws-profile <profile>` | AWS CLI named profile | default profile |
| `--web-domain <domain>` | Web app domain | `{slug}.vercel.app` |
| `--bundle-id <id>` | Mobile app bundle identifier | `com.anyware.{name}` |
| `--apple-team-id <id>` | Apple Developer Team ID (skip for no iOS) | *(none)* |
| `--source <path>` | Path to the source project to clone from | `../loyalty-and-ordering-operating-frontend` |
| `--dry-run` | Preview only, no real changes | off |
| `--skip-infra` | Skip AWS deployment, generate configs with mock values | off |
| `--yes` | Non-interactive mode, use defaults | off |

### generate

A shortcut for config-only mode. Equivalent to `provision --skip-infra`. Useful when you want to regenerate configuration files without touching AWS.

```bash
npx tsx src/index.ts generate --brand-name "Sushi House"
```

### list

Shows all tenants that have been provisioned, along with their status and date.

```bash
npx tsx src/index.ts list
```

Example output:
```
  Provisioned Tenants (2)

  Garnell              garnell              infra-deployed    2026-03-15
  Sushi House          sushi-house          configs-generated 2026-03-28
```

### destroy

Tears down a tenant's AWS resources and deletes local files.

```bash
# With confirmation prompt
npx tsx src/index.ts destroy sushi-house

# Skip confirmation
npx tsx src/index.ts destroy sushi-house --force
```

This runs `amplify env remove` to delete the CloudFormation stack and all associated AWS resources, then removes the local `tenants/{slug}/` directory.

---

## Project Structure

```
tenant-provisioner/
├── src/
│   ├── index.ts                    # CLI entry point -- defines all commands
│   ├── types/
│   │   └── tenant.ts               # Data types, validation schemas, constants
│   ├── commands/
│   │   ├── provision.ts            # Main provisioning workflow (8 steps)
│   │   ├── generate-config.ts      # Orchestrates all 6 config generators
│   │   ├── destroy.ts              # Tears down a tenant
│   │   └── list.ts                 # Lists all provisioned tenants
│   ├── generators/
│   │   ├── index.ts                # Re-exports all generators
│   │   ├── amplify-config.ts       # AWS Amplify configuration
│   │   ├── theme-config.ts         # Theme, branding, Lambda routes
│   │   ├── app-json.ts             # Expo app.json for mobile builds
│   │   ├── eas-json.ts             # EAS Build profiles (dev/preview/prod)
│   │   ├── enums-config.ts         # TypeScript enums and constants
│   │   └── vercel-config.ts        # Vercel deployment settings
│   ├── prompts/
│   │   └── collect-inputs.ts       # Interactive CLI questions
│   ├── utils/
│   │   ├── logger.ts               # Colored terminal output helpers
│   │   ├── naming.ts               # String transforms (slug, PascalCase, etc.)
│   │   ├── manifest.ts             # Read/write tenant manifest files
│   │   └── ssm-seeder.ts           # Seeds AWS SSM parameters for Lambdas
│   └── deployers/                  # Reserved for future deployment automation
├── templates/                      # Reserved for future template files
├── tenants/                        # Created at runtime -- one folder per tenant
├── package.json
├── tsconfig.json
└── .gitignore
```

---

## Understanding Each Component

### Entry Point (`src/index.ts`)

This is where the CLI starts. It uses the [Commander](https://github.com/tj/commander.js) library to define the four subcommands (`provision`, `generate`, `list`, `destroy`) and their flags. When you run the tool, Commander parses your arguments and calls the appropriate handler function.

**Key things to notice:**
- The `generate` command is really just a shortcut -- it calls the same `runProvision()` function as `provision`, but with `skipInfra: true`.
- All CLI option names use kebab-case (`--brand-name`), but they're converted to camelCase (`brandName`) when passed to the handler.

### Types and Schemas (`src/types/tenant.ts`)

This is the **data model** for the entire tool. If you want to understand what data flows through the system, start here.

**`TenantInput`** -- What the user provides (validated by a [Zod](https://zod.dev/) schema):
- `brandName` -- the only required field (e.g., "Garnell")
- `primaryColor` -- must be a valid hex color like `#FF5733`
- `awsRegion` -- defaults to `us-east-2`
- `sourceProjectPath` -- where to find the project to clone

**`TenantConfig`** -- The resolved configuration (input + computed values):
- `tenantSlug` -- a URL-safe version of the brand name (e.g., "Pablo & Abdo" becomes `pablo-abdo`)
- `bundleIdentifier` -- the mobile app ID (e.g., `com.anyware.pabloabdo`)
- `webDomain` -- defaults to `{slug}.vercel.app`

**`AmplifyOutputs`** -- Values extracted from the deployed AWS infrastructure:
- Cognito User Pool IDs (authentication)
- AppSync endpoint (GraphQL API)
- S3 bucket name (file storage)
- Lambda function names (backend logic)

**`TenantManifest`** -- Metadata saved for each tenant to track provisioning status.

**`OPERATION_IDS`** -- A constants object mapping operation names to route numbers inside the Lambda functions. These are the same for every tenant -- they're baked into the Lambda code.

### Interactive Prompts (`src/prompts/collect-inputs.ts`)

Uses the [Inquirer](https://github.com/SBoudrias/Inquirer.js) library to ask the user questions when running in interactive mode. Each field either uses a value from CLI flags, asks the user, or applies a default (in non-interactive mode).

The prompts include validation -- for example, the primary color input rejects anything that isn't a valid hex color.

### Commands

#### `provision.ts` -- The Main Workflow

This is the most important file. It orchestrates the entire provisioning process in 8 steps (or 4 if `--skip-infra`). Here's what each step does:

1. **Collect inputs** -- Gets user input and validates it with Zod
2. **Clone source project** -- Copies the source project via `rsync` (with a `cp` fallback) into `tenants/{slug}/project/`, excluding `node_modules`, `.git`, build artifacts, etc.
3. **Amplify init** -- Creates a new Amplify environment in the cloned project. It cleans up leftover state from the source project and runs `amplify init --envName {slug}` in headless mode.
4. **Seed SSM parameters** -- Copies Lambda environment variables from the source environment to the new one (see [ssm-seeder.ts](#ssm-seeder) below).
5. **Amplify push** -- Deploys all AWS infrastructure. This is the longest step (10-20 minutes) as it creates CloudFormation stacks for Cognito, AppSync, S3, Lambda, and more.
6. **Generate configs** -- Reads the deployed resource IDs from the Amplify output files and generates 6 configuration files.
7. **Inject configs** -- Copies those generated config files into the correct locations within the cloned project.
8. **Write manifest** -- Saves a `manifest.json` that records everything: status, config file paths, and a list of manual follow-up steps.

It also contains helper functions:
- `resolveConfig()` -- computes derived values from user input (slug, bundle ID, domain)
- `readAmplifyOutputs()` -- parses the Amplify-generated config files to extract endpoint URLs and resource IDs
- `getMockOutputs()` -- provides placeholder values for dry-run / skip-infra modes
- `getSourceAuthParams()` -- reads social login provider credentials from the source project
- `getManualSteps()` -- returns the list of things you still need to do after provisioning

#### `generate-config.ts` -- Config Generation Orchestrator

Calls all 6 generators, writes their output to disk, and returns the list of generated file paths. This is the bridge between the provisioning logic and the individual generators.

#### `destroy.ts` -- Tenant Teardown

Reads the tenant's manifest, shows a confirmation prompt, runs `amplify env remove` to delete all AWS resources, and removes the local directory.

#### `list.ts` -- Tenant Listing

Scans the `tenants/` directory for folders containing a `manifest.json`, reads each one, and displays a formatted table.

### Generators

Each generator is a pure function: it takes configuration data in and returns a string of file content out. No side effects, no file I/O -- that's handled by `generate-config.ts`.

#### `amplify-config.ts`
Generates `amplifyconfiguration.json` -- the file that tells the Amplify JS SDK how to connect to your AWS backend. Contains:
- AppSync GraphQL endpoint and API key
- Cognito User Pool and Identity Pool IDs
- OAuth configuration (redirect URLs, scopes, social providers)
- S3 bucket details
- API Gateway endpoints (AdminQueries, WhatsApp)

#### `theme-config.ts`
Generates `themeConfig.ts` -- a TypeScript file that the frontend app imports for branding and routing. Contains:
- Brand name and app title
- Logo and splash screen paths
- S3 bucket URL for assets
- Lambda function names
- All operation route IDs (what number to pass to the Lambda to trigger a specific action)

#### `app-json.ts`
Generates `app.json` -- the [Expo](https://expo.dev/) configuration for mobile app builds. Contains the Android package name and iOS bundle identifier. The EAS project ID is left as a placeholder (`REPLACE_AFTER_EAS_INIT`) because it needs to be generated via `eas init`.

#### `eas-json.ts`
Generates `eas.json` -- [EAS Build](https://docs.expo.dev/build/introduction/) profiles for development, preview, and production builds. Includes iOS-specific settings (resource class, Xcode image) only if an Apple Team ID was provided.

#### `enums-config.ts`
Generates `enums.ts` -- TypeScript enums used throughout the frontend app. This includes:
- `LocalStorageKeys` -- keys for cached data
- `LambdaFunctions` -- Lambda function names
- `callCenterOperationsIds` -- route numbers for the call center Lambda
- `OrderType`, `OrderStatus`, `Tender` -- business domain enums
- `ChannelLogin` -- social login providers
- API endpoints for SMS and WhatsApp

#### `vercel-config.ts`
Generates `vercel.json` -- deployment settings for [Vercel](https://vercel.com/). Configures it to use Vite as the framework, `yarn` for install/build, and adds a catch-all rewrite rule for single-page app routing.

### Utilities

#### `naming.ts` -- String Transforms

Small, pure helper functions that convert brand names into various formats needed across the tool:

| Function | Input | Output | Used For |
|---|---|---|---|
| `toSlug()` | `"Pablo & Abdo"` | `"pablo-abdo"` | Directory names, Amplify env names |
| `toPascalCase()` | `"pablo & abdo"` | `"PabloAbdo"` | Display names |
| `toLambdaPrefix()` | `"pablo-abdo"` | `"pabloabdo"` | Lambda function naming |
| `toBundleId()` | `"Pablo & Abdo"` | `"com.anyware.pabloabdo"` | Mobile app identifiers |
| `toStackName()` | `"pablo-abdo"` | `"TenantStack-pablo-abdo"` | CloudFormation stack names |
| `toS3BucketName()` | `"pablo-abdo"` | `"tenant-assets-pablo-abdo"` | S3 bucket names |

#### `logger.ts` -- Colored Output

A simple logging utility using [Chalk](https://github.com/chalk/chalk) for colored terminal output. Provides `log.info()`, `log.success()`, `log.warn()`, `log.error()`, `log.step()` (for progress like `[3/8]`), and `log.divider()`.

#### `manifest.ts` -- Tenant Persistence

Reads and writes `manifest.json` files in each tenant's directory. The manifest tracks:
- What was provisioned and when
- Current status (`pending`, `infra-deployed`, `configs-generated`, `deployed`, `failed`)
- Which config files were generated
- What manual steps remain

Also provides `listTenants()` which scans the `tenants/` directory for all provisioned tenants.

#### `ssm-seeder.ts` -- Lambda Environment Variable Seeding

This solves a specific Amplify problem: when you create a new Amplify environment, the Lambda functions don't automatically get the environment variables from the source environment (things like database table names, API keys, etc.). This utility:

1. Reads `amplify/team-provider-info.json` from the cloned project
2. Finds the source environment's Lambda function configurations
3. For each environment variable, adjusts any values that contain the source environment name (e.g., a DynamoDB table name like `Orders-garnell` becomes `Orders-sushi-house`)
4. Writes each variable as an SSM parameter at the path Amplify expects: `/amplify/{appId}/{envName}/AMPLIFY_function_{fnName}_{key}`

This ensures that when `amplify push` runs, the Lambdas have all the environment variables they need.

---

## The Provisioning Pipeline Step by Step

Here's a visual walkthrough of what happens when you run `provision`:

```
                         ┌──────────────┐
                         │  User Input  │
                         │  (or flags)  │
                         └──────┬───────┘
                                │
                    ┌───────────▼───────────┐
                    │  Zod Validation       │
                    │  (TenantInputSchema)  │
                    └───────────┬───────────┘
                                │
                    ┌───────────▼───────────┐
                    │  Resolve Config       │
                    │  (compute slug,       │
                    │   bundleId, domain)   │
                    └───────────┬───────────┘
                                │
            ┌───────────────────▼───────────────────┐
            │  Clone Source Project                  │
            │  rsync (excluding node_modules, .git)  │
            │  → tenants/{slug}/project/             │
            └───────────────────┬───────────────────┘
                                │
            ┌───────────────────▼───────────────────┐
            │  amplify init --envName {slug}        │
            │  (creates new Amplify environment)    │
            └───────────────────┬───────────────────┘
                                │
            ┌───────────────────▼───────────────────┐
            │  Seed SSM Parameters                  │
            │  (copy Lambda env vars from source)   │
            └───────────────────┬───────────────────┘
                                │
            ┌───────────────────▼───────────────────┐
            │  amplify push --yes                   │
            │  (deploys all AWS infrastructure)     │
            │  ⏱ ~10-20 minutes                     │
            └───────────────────┬───────────────────┘
                                │
            ┌───────────────────▼───────────────────┐
            │  Read Amplify Outputs                 │
            │  (extract Cognito, AppSync, S3 IDs)   │
            └───────────────────┬───────────────────┘
                                │
        ┌───────────┬───────────┼───────────┬───────────┬───────────┐
        ▼           ▼           ▼           ▼           ▼           ▼
   amplify-    theme-      app.json    eas.json    enums.ts    vercel-
   config.json Config.ts                                       .json
        │           │           │           │           │           │
        └───────────┴───────────┴─────┬─────┴───────────┴───────────┘
                                      │
                    ┌─────────────────▼─────────────────┐
                    │  Inject Configs Into Project      │
                    │  (copy to correct paths)          │
                    └─────────────────┬─────────────────┘
                                      │
                    ┌─────────────────▼─────────────────┐
                    │  Write manifest.json              │
                    │  (status, files, manual steps)    │
                    └─────────────────┬─────────────────┘
                                      │
                    ┌─────────────────▼─────────────────┐
                    │  Print Summary                    │
                    │  (generated files + next steps)   │
                    └──────────────────────────────────┘
```

---

## What Gets Created for Each Tenant

After provisioning, you'll find this on your local filesystem:

```
tenants/sushi-house/
├── manifest.json                  # Provisioning metadata and status
├── amplifyconfiguration.json      # AWS Amplify SDK config
├── themeConfig.ts                 # Branding and Lambda route config
├── app.json                       # Expo mobile app config
├── eas.json                       # EAS Build profiles
├── enums.ts                       # TypeScript enums and constants
├── vercel.json                    # Vercel deployment config
└── project/                       # Full clone of the source project
    ├── amplify/                   #   with a new Amplify env initialized
    ├── packages/
    │   ├── menu/themeConfig.ts    #   ← injected
    │   └── constants/enums.ts     #   ← injected
    ├── app.json                   #   ← injected
    ├── eas.json                   #   ← injected
    ├── vercel.json                #   ← injected
    └── src/
        └── amplifyconfiguration.json  # ← generated by amplify push
```

And on AWS, the following resources are created:
- **Cognito User Pool** -- handles user authentication (email, phone, social login)
- **Cognito Identity Pool** -- provides temporary AWS credentials to the app
- **AppSync GraphQL API** -- the main data API
- **S3 Bucket** -- stores user-uploaded files and brand assets
- **Lambda Functions** -- backend logic for user operations and call center operations
- **API Gateway** -- REST endpoints for admin queries

---

## Contributing

### Development Setup

```bash
# Install dependencies
npm install

# Run in development mode (uses tsx for fast TypeScript execution)
npm run dev -- provision --dry-run --brand-name "Test Brand"

# Build for production
npm run build

# Run the built version
node dist/index.js provision --dry-run --brand-name "Test Brand"
```

### Where to Start Reading the Code

If you're new to the codebase, read the files in this order:

1. **`src/types/tenant.ts`** -- understand the data model first
2. **`src/index.ts`** -- see how the CLI commands are defined
3. **`src/prompts/collect-inputs.ts`** -- see what inputs the tool collects
4. **`src/commands/provision.ts`** -- the main workflow that ties everything together
5. **`src/commands/generate-config.ts`** -- how config generation is orchestrated
6. **Any generator in `src/generators/`** -- pick one to see how configs are built
7. **`src/utils/`** -- helper functions used throughout

### Adding a New Generator

If the frontend app needs a new configuration file per tenant:

1. Create a new file in `src/generators/` (e.g., `firebase-config.ts`)
2. Export a function that takes `TenantConfig` and/or `AmplifyOutputs` and returns a string:
   ```typescript
   import type { TenantConfig } from "../types/tenant.js";

   export function generateFirebaseConfig(tenant: TenantConfig): string {
     const config = {
       projectId: `anyware-${tenant.tenantSlug}`,
       // ...
     };
     return JSON.stringify(config, null, 2);
   }
   ```
3. Add the export to `src/generators/index.ts`
4. Add the generator call in `src/commands/generate-config.ts` in the `files` array
5. Add an injection mapping in `src/commands/provision.ts` in the `configMappings` array (if it should be copied into the project)

### Adding a New CLI Option

1. Add the field to the Zod schema in `src/types/tenant.ts`
2. Add it to the relevant interface (`TenantInput` or `TenantConfig`)
3. Add the `--flag` definition to the command in `src/index.ts`
4. Add an interactive prompt for it in `src/prompts/collect-inputs.ts`
5. Use it wherever needed in the generators or provisioning logic

### Code Style

- **TypeScript** with strict mode enabled
- **ES Modules** (`import`/`export`, not `require`)
- All source files use the `.ts` extension, but import paths use `.js` (required by Node.js ESM resolution with TypeScript)
- Pure functions where possible -- generators have no side effects
- [Zod](https://zod.dev/) for runtime validation of user inputs
- [Chalk](https://github.com/chalk/chalk) for terminal colors (via the `log` utility)

---

## Dependencies

| Package | What It Does |
|---|---|
| [commander](https://github.com/tj/commander.js) | Parses CLI commands and flags |
| [inquirer](https://github.com/SBoudrias/Inquirer.js) | Interactive terminal prompts |
| [zod](https://zod.dev/) | Runtime schema validation for inputs |
| [chalk](https://github.com/chalk/chalk) | Colored terminal output |
| [ora](https://github.com/sindresorhus/ora) | Spinner animations for long-running operations |
| [tsx](https://github.com/privatenumber/tsx) | Runs TypeScript files directly (dev only) |
| [typescript](https://www.typescriptlang.org/) | TypeScript compiler (dev only) |
