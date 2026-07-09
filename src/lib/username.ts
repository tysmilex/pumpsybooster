// Deterministic username derived from email + user id (no DB needed).
// Example: "samuel@gmail.com" + uuid -> "samuel472"
export function deriveUsername(email?: string | null, userId?: string | null): string {
  const prefixRaw = (email ?? "user").split("@")[0] ?? "user";
  const clean = prefixRaw.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) || "user";
  // 3-digit suffix derived from userId so it's stable per account
  let n = 0;
  for (const ch of (userId ?? email ?? "x")) n = (n * 31 + ch.charCodeAt(0)) % 1000;
  return `${clean}${n.toString().padStart(3, "0")}`;
}
