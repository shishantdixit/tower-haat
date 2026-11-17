import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { BusinessCard, Directory } from '../core/api/models';
import CustomerHome, { greeting } from './customer-home';

const card = (overrides: Partial<BusinessCard>): BusinessCard => ({
  id: 'b',
  name: 'Kitchen',
  description: null,
  businessTypeName: 'Food',
  categoryId: 'kitchen',
  categoryName: 'Home kitchen',
  orderingEnabled: true,
  isOpenNow: true,
  opensAt: '08:00',
  closesAt: '21:00',
  coverPhotoUrl: null,
  isAcceptingOrders: true,
  minOrderValue: 0,
  deliveryCharge: 0,
  isPureVeg: false,
  dishes: [],
  ...overrides,
});

const directory: Directory = {
  categories: [
    { id: 'kitchen', name: 'Home kitchen', count: 1 },
    { id: 'bakery', name: 'Bakery and desserts', count: 1 },
    { id: 'music', name: 'Music', count: 1 },
  ],
  businesses: [
    card({
      id: 'b1',
      name: "Asha's Kitchen",
      isPureVeg: true,
      deliveryCharge: 20,
      minOrderValue: 150,
      dishes: ['Veg thali', 'Rajma chawal'],
    }),
    card({
      id: 'b2',
      name: "Meena's Bakes",
      categoryId: 'bakery',
      categoryName: 'Bakery and desserts',
      isOpenNow: false,
      isAcceptingOrders: false,
      opensAt: '16:00',
      closesAt: '20:30',
      dishes: ['Chocolate cake', 'Chicken puff'],
    }),
    card({
      id: 'b3',
      name: "Riya's Music Class",
      businessTypeName: 'Tuition',
      categoryId: 'music',
      categoryName: 'Music',
      orderingEnabled: false,
      isAcceptingOrders: false,
    }),
  ],
};

describe('CustomerHome', () => {
  async function render() {
    TestBed.configureTestingModule({
      imports: [CustomerHome],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(CustomerHome);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/directory/businesses').flush(directory);
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const refresh = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const kitchens = () =>
      Array.from(el.querySelectorAll('a.kitchen h3')).map((e) => e.textContent?.trim());
    const chip = (text: string) =>
      Array.from(el.querySelectorAll<HTMLButtonElement>('.chips button')).find((b) =>
        b.textContent?.includes(text),
      )!;
    return { el, refresh, kitchens, chip };
  }

  it('puts kitchens taking orders first, closed ones later and other services last', async () => {
    const { el, kitchens } = await render();

    const sections = Array.from(el.querySelectorAll('h2.section-title')).map((h) =>
      h.textContent?.trim(),
    );
    expect(sections[0]).toContain('Order now');
    expect(sections.slice(1)).toEqual(['Opening later', 'More from your society']);
    expect(kitchens()).toEqual(["Asha's Kitchen", "Meena's Bakes"]);

    const asha = el.querySelector('a.kitchen')!.textContent!;
    expect(asha).toContain('Veg thali · Rajma chawal');
    expect(asha).toContain('₹20 delivery');
    expect(asha).toContain('Min ₹150');
    expect(asha).toContain('Pure veg');
    expect(el.textContent).toContain('Closed · opens 4 pm');
    expect(el.querySelector('.menu-row.other')?.textContent).toContain("Riya's Music Class");
  });

  it('searches dishes and filters by pure veg and category', async () => {
    const { el, refresh, kitchens, chip } = await render();

    const search = el.querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = 'chocolate';
    search.dispatchEvent(new Event('input'));
    await refresh();
    expect(kitchens()).toEqual(["Meena's Bakes"]);

    search.value = '';
    search.dispatchEvent(new Event('input'));
    chip('Pure veg').click();
    await refresh();
    expect(kitchens()).toEqual(["Asha's Kitchen"]);

    chip('Pure veg').click();
    chip('Bakery').click();
    await refresh();
    expect(kitchens()).toEqual(["Meena's Bakes"]);
  });

  it('greets by the time of day', () => {
    expect(greeting(8)).toBe('Good morning');
    expect(greeting(14)).toBe('Good afternoon');
    expect(greeting(20)).toBe('Good evening');
    expect(greeting(2)).toBe('Good evening');
  });
});
