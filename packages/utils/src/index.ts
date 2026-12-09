export {
  ZERO_DECIMAL_CURRENCIES,
  THREE_DECIMAL_CURRENCIES,
  getCurrencyDecimals,
  toMajorAmount,
  toMinorAmount,
  formatCurrencyAmount,
  type FormatCurrencyOptions,
} from "./currency.js";

export { formatOrderNumber } from "./order.js";

export { formatDateTime, getErrorMessage } from "./format.js";
export {
  getUserErrorMessage,
  formatActionError,
  isTechnicalErrorMessage,
  type StructuredErrorLike,
} from "./errors.js";

export { HANDLE_PATTERN, isValidHandle, slugifyHandle } from "./slug.js";

export {
  parseSemver,
  compareSemver,
  satisfiesSemverRange,
  type ParsedSemver,
} from "./semver.js";

export { matchPermission, hasPermissionMatch } from "./permissions.js";

export {
  COUNTRY_PRESETS,
  COUNTRY_OPTIONS,
  CURRENCY_OPTIONS,
  DEFAULT_COUNTRY_CODE,
  DEFAULT_CURRENCY_CODE,
  DEFAULT_SUPPORTED_CURRENCY_CODES,
  getCountryPreset,
  getSuggestedCurrencyForCountry,
  toRegionCountryInput,
  type CountryPreset,
  type CountryPresetCode,
  type CountryOption,
  type CurrencyOption,
  type RegionCountryInput,
} from "./locale.js";
