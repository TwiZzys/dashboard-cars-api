import data from './plate-data.json' with { type: 'json' };

const LETTER_CODES = new Set<string>(data.flat_allowed_letter_codes);
const SERIES_LETTERS = new Set<string>(data.allowed_letters_standard);
const SPECIAL_SERIES = new Set<string>(Object.keys(data.special_online_series));

// Кириличні літери, що виглядають як латинські (ДСТУ/наказ МВС)
const CYRILLIC_TO_LATIN: Record<string, string> = {
  А: 'A',
  В: 'B',
  Е: 'E',
  Н: 'H',
  І: 'I',
  К: 'K',
  М: 'M',
  О: 'O',
  Р: 'P',
  Т: 'T',
  Х: 'X',
};

export function normalizePlate(raw: string): string {
  return raw
    .replace(/[\s-]/g, '')
    .toUpperCase()
    .replace(/./g, (ch) => CYRILLIC_TO_LATIN[ch] ?? ch);
}

export function isValidPlate(raw: string): boolean {
  const plate = normalizePlate(raw);

  const match = /^([A-Z]{2})(\d{4})([A-Z]{2})$/.exec(plate);
  if (!match) {
    return false;
  }

  const [, prefix, digits, series] = match;

  if (digits === '0000') {
    return false;
  }

  const prefixOk = LETTER_CODES.has(prefix) || SPECIAL_SERIES.has(prefix);
  if (!prefixOk) {
    return false;
  }

  return [...series].every((ch) => SERIES_LETTERS.has(ch));
}
