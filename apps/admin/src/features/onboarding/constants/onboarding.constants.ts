export const ONBOARDING_COMPLETED_KEY = "zay_admin_onboarding_completed";

export const CURRENCY_OPTIONS = [
  { value: "usd", label: "USD — US Dollar ($)" },
  { value: "mmk", label: "MMK — Myanmar Kyat (Ks)" },
  { value: "thb", label: "THB — Thai Baht (฿)" },
  { value: "eur", label: "EUR — Euro (€)" },
  { value: "gbp", label: "GBP — British Pound (£)" },
  { value: "sgd", label: "SGD — Singapore Dollar (S$)" },
  { value: "jpy", label: "JPY — Japanese Yen (¥)" },
];

export const COUNTRY_PRESETS: Record<string, { iso2: string; name: string }> = {
  us: { iso2: "us", name: "United States" },
  mm: { iso2: "mm", name: "Myanmar" },
  th: { iso2: "th", name: "Thailand" },
  sg: { iso2: "sg", name: "Singapore" },
  gb: { iso2: "gb", name: "United Kingdom" },
  jp: { iso2: "jp", name: "Japan" },
};

export const COUNTRY_OPTIONS = Object.values(COUNTRY_PRESETS).map((c) => ({
  value: c.iso2,
  label: `${c.name} (${c.iso2.toUpperCase()})`,
}));
