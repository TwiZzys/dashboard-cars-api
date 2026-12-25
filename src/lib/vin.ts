const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;

export function normalizeVin(raw: string): string {
  return raw.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidVin(raw: string): boolean {
  return VIN_PATTERN.test(normalizeVin(raw));
}
