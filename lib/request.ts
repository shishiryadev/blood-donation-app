export const TYPES = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];
export const message = (type: string) => `${type} blood needed at City Care Hospital, Andheri. Can you come today? Reply YES or NO.`;

export function localRead(text: string) {
  const found = [...text.matchAll(/(?<![a-z])(AB|A|B|O)\s*(\+|-|positive|negative|pos\b|neg\b)/gi)]
    .map(m => m[1].toUpperCase() + (/^(\+|p)/i.test(m[2]) ? '+' : '-'));
  const types = [...new Set(found)];
  const n = Number(text.match(/(\d+)\s*(units?|bags?)/i)?.[1]);
  return { type: types.length === 1 ? types[0] : null, several: types.length > 1, units: n >= 1 ? n : null };
}
