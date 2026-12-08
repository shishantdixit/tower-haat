/** A dish read from a pasted menu, before the owner checks it. */
export interface ParsedDish {
  name: string;
  price: number;
  description: string | null;
  isVeg: boolean;
}

const NON_VEG =
  /\b(chicken|mutton|lamb|keema|kheema|fish|machh?li|machher|prawns?|shrimps?|egg|eggs|anda|ande|omelette?|murg|murgh|gosht|kosha mangsho|mangsho|biryani chicken|non[- ]?veg)\b/i;

// "Rs 150", "Rs. 150", "₹150", "150/-", "150 rs", "INR 150", "@150"
const PRICE = /(?:₹|rs\.?|inr|@)\s*(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s*(?:\/-|rs\.?|rupees|₹)?\s*$/i;

/**
 * Turns a menu as kitchens post it on WhatsApp into dishes: one per line with a price, e.g.
 * "1. Paneer thali - ₹150", "Rajma chawal 120/-", "🍗 Chicken curry (serves 2) Rs 220".
 * Lines without a price are headings or notes and are skipped; text in brackets becomes the
 * description. Veg is guessed from the name, and the owner can change it before saving.
 */
export function parseMenu(text: string): ParsedDish[] {
  const dishes: ParsedDish[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw
      .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
      .replace(/^\s*(?:\d+[.)]|[-*•▪►✓✔]+)\s*/u, '')
      .trim();
    const match = line.match(PRICE);
    if (!match) {
      continue;
    }
    const price = Number(match[1] ?? match[2]);
    let name = line.slice(0, match.index).replace(/[\s:–—=|-]+$/u, '').trim();
    if (!name || price <= 0 || price > 10_000 || /^\d+$/.test(name)) {
      continue;
    }
    let description: string | null = null;
    const bracket = name.match(/^(.*?)\s*[([]([^)\]]+)[)\]]\s*$/);
    if (bracket && bracket[1].trim() && !/^\d+\s*(pcs?|pieces?)$/i.test(bracket[2].trim())) {
      name = bracket[1].trim();
      description = bracket[2].trim();
    }
    name = name.replace(/\s+/g, ' ');
    name = name.charAt(0).toUpperCase() + name.slice(1);
    dishes.push({ name: name.slice(0, 100), price, description, isVeg: !NON_VEG.test(`${name} ${description ?? ''}`) });
  }
  return dishes;
}
