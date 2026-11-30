export function barcodeCandidates(code: string): string[] {
  const digits = code.replace(/\D/g, '');
  const candidates = [digits];
  if (digits.length === 13 && digits.startsWith('0')) candidates.push(digits.slice(1));
  if (digits.length === 12) candidates.push(`0${digits}`);
  return candidates.filter((candidate, index) => /^\d{8,14}$/.test(candidate) && candidates.indexOf(candidate) === index);
}
