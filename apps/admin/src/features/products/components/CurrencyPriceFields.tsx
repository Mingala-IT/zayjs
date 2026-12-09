import { Field, Input } from "@zay/ui";
import { formatCurrencyAmount, getCurrencyDecimals } from "@zay/utils";
import type { ActiveCurrency } from "../hooks/useActiveCurrencies";

export function CurrencyPriceFields({
  currencies,
  values,
  errors,
  onChange,
}: {
  currencies: ActiveCurrency[];
  values: Record<string, string | undefined>;
  errors?: Record<string, string | undefined>;
  onChange: (currencyCode: string, nextValue: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {currencies.map((currency) => {
          const code = currency.code;
          const upper = code.toUpperCase();
          const decimals = getCurrencyDecimals(code);
          const rawVal = values[code] ?? "";
          const trimmed = rawVal.trim();
          const parsed = trimmed === "" ? null : Number(trimmed);
          const isValidInt = parsed !== null && Number.isInteger(parsed) && parsed >= 0;

          const labelSuffix =
            currency.regionNames.length > 0
              ? ` · ${currency.regionNames.slice(0, 2).join(", ")}`
              : currency.isDefault
                ? " · Default"
                : "";

          const unitHint =
            decimals === 0
              ? "Whole units (0 decimals)"
              : decimals === 3
                ? "Minor units (1/1000)"
                : `Minor units (e.g. 1000 = ${formatCurrencyAmount(1000, code)})`;

          const hint =
            isValidInt && parsed !== null
              ? `${parsed.toLocaleString()} = ${formatCurrencyAmount(parsed, code)}`
              : unitHint;

          return (
            <Field key={code} label={`${upper}${labelSuffix}`} hint={hint} error={errors?.[code]}>
              <Input
                type="number"
                min={0}
                step={1}
                placeholder="Leave blank to skip"
                value={rawVal}
                onChange={(e) => onChange(code, e.target.value)}
              />
            </Field>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-500">
        Currencies sync automatically from Settings → Store and Regions. Leave any currency blank if
        this variant is not sold in that currency.
      </p>
    </div>
  );
}
