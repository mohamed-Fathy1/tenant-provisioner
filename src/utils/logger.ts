import chalk from "chalk";

export const log = {
  info: (msg: string) => console.log(chalk.blue("INFO"), msg),
  success: (msg: string) => console.log(chalk.green("DONE"), msg),
  warn: (msg: string) => console.log(chalk.yellow("WARN"), msg),
  error: (msg: string) => console.log(chalk.red("ERROR"), msg),
  step: (n: number, total: number, msg: string) =>
    console.log(chalk.cyan(`[${n}/${total}]`), msg),
  divider: () => console.log(chalk.gray("─".repeat(50))),
};
