export function buildPortfolioIdentifier(name: string | null | undefined, fallbackId: string): string {
  const slug = String(name ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);

  return slug ? `PORT_${slug}` : `PORT_${fallbackId.slice(0, 8).toUpperCase()}`;
}
