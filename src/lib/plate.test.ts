import { describe, expect, it } from 'vitest';

import { isValidPlate, normalizePlate } from './plate.js';
import data from './plate-data.json' with { type: 'json' };

describe('цілісність довідника номерів', () => {
  it('немає дублів серед літерних кодів регіонів', () => {
    const codes = data.flat_allowed_letter_codes;
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('кожен літерний код регіону є в загальному списку', () => {
    const all = new Set(data.flat_allowed_letter_codes);
    for (const region of data.regions) {
      for (const code of region.letter_codes) {
        expect(all.has(code)).toBe(true);
      }
    }
  });

  it('регіонів 27', () => {
    expect(data.regions.length).toBe(27);
  });
});

describe('нормалізація', () => {
  it('прибирає пробіли і дефіси, піднімає регістр', () => {
    expect(normalizePlate('aa 1234-bb')).toBe('AA1234BB');
  });

  it('замінює кирилицю на латиницю', () => {
    expect(normalizePlate('КА 1234 ВВ')).toBe('KA1234BB');
  });
});

describe('валідація номера', () => {
  it.each(['AA1234BB', 'KA 1234 BB', 'DI1234AB', 'КА 1234 ВВ'])(
    'валідний: %s',
    (plate) => {
      expect(isValidPlate(plate)).toBe(true);
    },
  );

  it.each(['AA0000BB', 'AD1234BB', 'ZZ1234BB', 'AA123BB'])(
    'невалідний: %s',
    (plate) => {
      expect(isValidPlate(plate)).toBe(false);
    },
  );
});
