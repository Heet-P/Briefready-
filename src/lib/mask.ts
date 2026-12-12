const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Phone numbers: optional +country code, 10+ digits with spaces/dashes/brackets.
const PHONE = /(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,5}\)?[\s-]?){2,4}\d{2,5}/g;

function digits(s: string): number {
  return (s.match(/\d/g) || []).length;
}

/**
 * Masks emails and phone numbers before text goes to the AI.
 * The masked string has the SAME LENGTH as the original, so every character
 * position (and therefore every quote span) maps 1:1 back to the original text.
 */
export function maskContacts(text: string): { masked: string; count: number } {
  let count = 0;
  let masked = text.replace(EMAIL, (m) => {
    count++;
    return "#".repeat(m.length);
  });
  masked = masked.replace(PHONE, (m) => {
    if (digits(m) < 10) return m;
    count++;
    return "#".repeat(m.length);
  });
  return { masked, count };
}
