import { parseUnits } from 'viem';

/** Decimal text to token units. A comma works as the decimal separator and
 *  spaces are ignored. Undefined when empty, "invalid" when it is not an
 *  amount or has more decimals than the token. */
export const parseAmount = (
  text: string,
  decimals: number,
): bigint | 'invalid' | undefined => {
  const normalized = text.replace(/\s/g, '').replace(',', '.');
  if (normalized === '') return undefined;
  const match = /^(\d*)(?:\.(\d*))?$/.exec(normalized);
  if (!match || normalized === '.') return 'invalid';
  if ((match[2] ?? '').length > decimals) return 'invalid';
  return parseUnits(normalized, decimals);
};

/** Why `parseAmount` said "invalid", for the form's reason line. */
export const invalidAmountText = (decimals: number) => {
  return `Invalid amount: use digits with one decimal point or comma, up to ${decimals} decimals.`;
};
