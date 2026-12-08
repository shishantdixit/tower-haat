import { parseMenu } from './menu-parse';

describe('pasting a WhatsApp menu', () => {
  it('reads dishes and prices in the ways kitchens write them', () => {
    const dishes = parseMenu(`🍛 *Aaj ka menu* 🍛
1. Paneer thali - ₹150
2) Rajma chawal 120/-
• Aloo paratha (2 pcs) Rs. 90
🍗 Chicken curry (serves 2) Rs 220
Masala chai @25
Order before 12 pm!`);

    expect(dishes).toEqual([
      { name: 'Paneer thali', price: 150, description: null, isVeg: true },
      { name: 'Rajma chawal', price: 120, description: null, isVeg: true },
      { name: 'Aloo paratha (2 pcs)', price: 90, description: null, isVeg: true },
      { name: 'Chicken curry', price: 220, description: 'serves 2', isVeg: false },
      { name: 'Masala chai', price: 25, description: null, isVeg: true },
    ]);
  });

  it('guesses non-veg from Hindi and English words', () => {
    expect(parseMenu('Anda curry 80\nMachli fry 200\nEgg bhurji 70\nDal makhani 150').map((d) => d.isVeg)).toEqual([
      false,
      false,
      false,
      true,
    ]);
  });

  it('skips headings, phone numbers and lines without a price', () => {
    expect(parseMenu('Lunch menu\nCall 9876543210\nDelivery free\n')).toEqual([]);
  });
});
