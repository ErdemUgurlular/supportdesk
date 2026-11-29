export function normalizePositiveBigIntId(value) {
  const id = String(value ?? "").trim();

  if (!/^[1-9]\d{0,18}$/.test(id)) {
    return null;
  }

  if (BigInt(id) > 9223372036854775807n) {
    return null;
  }

  return id;
}
