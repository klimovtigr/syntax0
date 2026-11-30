const STORAGE_KEY = 'syntax0_credits';
const DEFAULT_CREDITS = 2;

export function getCredits(): number {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === null) return DEFAULT_CREDITS;
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : DEFAULT_CREDITS;
  } catch {
    return DEFAULT_CREDITS;
  }
}

export function setCredits(n: number) {
  try {
    localStorage.setItem(STORAGE_KEY, String(Math.max(0, n)));
  } catch {
    /* noop */
  }
}

export function spendCredit(): boolean {
  const c = getCredits();
  if (c <= 0) return false;
  setCredits(c - 1);
  return true;
}

export function addCredits(n: number) {
  setCredits(getCredits() + n);
}

export const PROMO_CODE = 'SYNTAX0PRO';
export const PROMO_BONUS = 20;
export const TOPUP_STARS = 150;
export const TOPUP_RUB = 299;
export const TOPUP_GENERATIONS = 10;
