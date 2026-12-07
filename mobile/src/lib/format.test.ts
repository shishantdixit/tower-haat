import { formatPhone, greeting, istDateTime, istTime, rupees, time12 } from './format';

describe('formatting', () => {
  it('writes times the Indian way', () => {
    expect(time12('18:30')).toBe('6:30 pm');
    expect(time12('00:00')).toBe('12 am');
    expect(time12('12:05')).toBe('12:05 pm');
    expect(time12(null)).toBe('');
  });

  it('writes rupees with Indian grouping', () => {
    expect(rupees(120)).toBe('₹120');
    expect(rupees(1250)).toBe('₹1,250');
    expect(rupees(125000)).toBe('₹1,25,000');
    expect(rupees(99.5)).toBe('₹99.50');
  });

  it('shows UTC instants in Indian time', () => {
    expect(istTime('2026-11-17T14:35:00Z')).toBe('8:05 pm');
    expect(istDateTime('2026-11-17T20:00:00Z')).toBe('18 Nov, 1:30 am');
  });

  it('greets by the time of day', () => {
    expect(greeting(8)).toBe('Good morning');
    expect(greeting(14)).toBe('Good afternoon');
    expect(greeting(21)).toBe('Good evening');
  });

  it('spaces Indian mobile numbers', () => {
    expect(formatPhone('+919820000001')).toBe('+91 98200 00001');
  });
});
