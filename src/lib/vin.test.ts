import { describe, expect, it } from 'vitest';

import { isValidVin, normalizeVin } from './vin.js';

describe('VIN формат', () => {
  it('нормалізує пробіли, дефіси і регістр', () => {
    expect(normalizeVin('wba 3a5c-0x 12345678')).toBe('WBA3A5C0X12345678');
  });

  it.each(['WBA3A5C0X12345678', 'JTDKN3DU5A0123456'])('валідний: %s', (vin) => {
    expect(isValidVin(vin)).toBe(true);
  });

  it.each([
    'WBA3A5C0X123456',
    'WBA3A5C0X123456789',
    'WBA3A5I0X1234567',
    'WBA3A5O0X1234567',
    'WBA3A5Q0X1234567',
    'WBA3A5C0X123456Ж',
  ])('невалідний: %s', (vin) => {
    expect(isValidVin(vin)).toBe(false);
  });
});
