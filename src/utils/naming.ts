export function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function toPascalCase(name: string): string {
  return name
    .split(/[^a-zA-Z0-9]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join("");
}

export function toLambdaPrefix(slug: string): string {
  return slug.replace(/-/g, "");
}

export function toBundleId(brandName: string): string {
  const clean = brandName.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `com.anyware.${clean}`;
}

export function toStackName(slug: string): string {
  return `TenantStack-${slug}`;
}

export function toS3BucketName(slug: string): string {
  return `tenant-assets-${slug}`;
}
