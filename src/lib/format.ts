export function formatMoney(amount: number, currency = 'KRW'): string {
  if (currency === 'KRW') return `${amount.toLocaleString('ko-KR')}원`;
  try {
    return new Intl.NumberFormat('ko-KR', { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toLocaleString('ko-KR')} ${currency}`;
  }
}

/** 입력 문자열에서 숫자만 추출해 정수로 (콤마 등 허용). 유효하지 않으면 null */
export function parseAmount(text: string): number | null {
  const digits = text.replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}
