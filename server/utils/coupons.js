// Discount codes come from the COUPONS setting, e.g. "WELCOME10:10,FRESH5:5" (code:percent).
export function findCoupon(code, setting = process.env.COUPONS || '') {
  const wanted = String(code || '').trim().toUpperCase();
  if (!wanted) return null;
  for (const entry of setting.split(',')) {
    const [name, value] = entry.split(':').map((s) => s.trim());
    const percent = Number(value);
    if (name?.toUpperCase() === wanted && percent > 0 && percent <= 90) return { code: wanted, percent };
  }
  return null;
}
