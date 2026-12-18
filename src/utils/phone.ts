import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js';

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

export const countriesWithCallingCodes = getCountries()
  .map((country) => ({
    country,
    name: regionNames.of(country) ?? country,
    callingCode: getCountryCallingCode(country),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));

export function phoneNumberForCountry(value: string, country: CountryCode): string | null {
  const parsed = parsePhoneNumberFromString(value.trim(), country);
  if (!parsed || parsed.ext || !parsed.isValid() || parsed.country !== country) return null;
  return parsed.number;
}
