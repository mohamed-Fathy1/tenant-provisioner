export function generateVercelConfig(): string {
  const config = {
    buildCommand: "yarn build",
    installCommand: "yarn install",
    framework: "vite",
    outputDirectory: "dist",
    rewrites: [{ source: "/(.*)", destination: "/index.html" }],
  };

  return JSON.stringify(config, null, 2);
}
