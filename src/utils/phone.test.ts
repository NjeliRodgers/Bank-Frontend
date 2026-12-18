import { describe, expect, it } from 'vitest';
import { countriesWithCallingCodes, phoneNumberForCountry } from './phone.js';

describe('phoneNumberForCountry', () => {
  it('converts and validates a national number with its selected country', () => {
    expect(phoneNumberForCountry('0741 618 656', 'KE')).toBe('+254741618656');
  });

  it('rejects invalid numbers and numbers that conflict with the selected country', () => {
    expect(phoneNumberForCountry('123', 'KE')).toBeNull();
    expect(phoneNumberForCountry('+254741618656', 'US')).toBeNull();
    expect(phoneNumberForCountry('0741 618 656 ext 123', 'KE')).toBeNull();
  });

  it('provides country calling codes for the selector', () => {
    expect(countriesWithCallingCodes.find(({ country }) => country === 'KE')).toMatchObject({
      name: 'Kenya',
      callingCode: '254',
    });
  });
});
