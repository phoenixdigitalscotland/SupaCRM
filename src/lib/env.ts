export function isProd(): boolean {
  return process.env.NODE_ENV === "production";
}

export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (value && value.trim()) return value;
  if (isProd()) throw new Error(`${name} must be set in production`);
  return "";
}

export function getPublicBaseUrl(): string {
  return (process.env.PUBLIC_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
}
