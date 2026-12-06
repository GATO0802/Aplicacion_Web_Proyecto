export interface ReferralCoupon {
  code: 'BIENVENIDA10';
  source: string;
}

const STORAGE_KEY = 'inkiron.referral-coupon';
const COUPON_CODE = 'BIENVENIDA10';
const SOURCE_PATTERN = /^[a-z0-9_-]{1,40}$/i;

export function readReferralCoupon(): ReferralCoupon | null {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return null;

  try {
    const value: unknown = JSON.parse(saved);
    if (
      typeof value === 'object'
      && value !== null
      && 'code' in value
      && value.code === COUPON_CODE
      && 'source' in value
      && typeof value.source === 'string'
      && SOURCE_PATTERN.test(value.source)
    ) {
      return { code: COUPON_CODE, source: value.source.toLowerCase() };
    }
  } catch (error) {
    console.warn('Se encontró un cupón de referencia inválido:', error);
  }

  localStorage.removeItem(STORAGE_KEY);
  return null;
}

export function receiveReferralCoupon(): ReferralCoupon | null {
  const existing = readReferralCoupon();
  if (existing) return existing;

  const source = new URLSearchParams(window.location.search).get('ref')?.trim() ?? '';
  if (!SOURCE_PATTERN.test(source)) return null;

  const coupon: ReferralCoupon = { code: COUPON_CODE, source: source.toLowerCase() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(coupon));
  return coupon;
}

export function consumeReferralCoupon(): void {
  localStorage.removeItem(STORAGE_KEY);
}
