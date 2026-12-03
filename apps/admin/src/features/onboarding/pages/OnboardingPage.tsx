import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Globe,
  Package,
  Sparkles,
  Store,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrencyDecimals } from "@zay/types";
import { Badge, Button, Card, Field, Input, Select, useToast, ZayLogo } from "@zay/ui";
import { productsApi } from "@/features/products/api/products.api";
import {
  useRegionMutations,
  useRegionsList,
  useSalesChannelsList,
  useStoreSettings,
  useUpdateStoreSettings,
} from "@/features/settings/hooks/useSettings";
import { queryKeys } from "@/shared/api/query-keys";
import { getErrorMessage } from "@/shared/lib/format";

const CURRENCY_OPTIONS = [
  { value: "usd", label: "USD — US Dollar ($)" },
  { value: "mmk", label: "MMK — Myanmar Kyat (Ks)" },
  { value: "thb", label: "THB — Thai Baht (฿)" },
  { value: "eur", label: "EUR — Euro (€)" },
  { value: "gbp", label: "GBP — British Pound (£)" },
  { value: "sgd", label: "SGD — Singapore Dollar (S$)" },
  { value: "jpy", label: "JPY — Japanese Yen (¥)" },
];

const COUNTRY_PRESETS: Record<string, { iso2: string; name: string }> = {
  us: { iso2: "us", name: "United States" },
  mm: { iso2: "mm", name: "Myanmar" },
  th: { iso2: "th", name: "Thailand" },
  sg: { iso2: "sg", name: "Singapore" },
  gb: { iso2: "gb", name: "United Kingdom" },
  jp: { iso2: "jp", name: "Japan" },
};

const COUNTRY_OPTIONS = Object.values(COUNTRY_PRESETS).map((c) => ({
  value: c.iso2,
  label: `${c.name} (${c.iso2.toUpperCase()})`,
}));

const STEPS = [
  { key: "store", title: "Store", icon: Store },
  { key: "region", title: "Region", icon: Globe },
  { key: "product", title: "First Product", icon: Package },
] as const;

export const ONBOARDING_COMPLETED_KEY = "zay_admin_onboarding_completed";

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [step, setStep] = useState<0 | 1 | 2>(0);

  const storeQuery = useStoreSettings();
  const updateStoreMutation = useUpdateStoreSettings();
  const regionsQuery = useRegionsList();
  const { saveMutation: createRegionMutation } = useRegionMutations();
  const channelsQuery = useSalesChannelsList();

  const existingStore = storeQuery.data?.store;
  const regions = regionsQuery.data?.regions ?? [];
  const channels = channelsQuery.data?.sales_channels ?? [];

  // Step 1 — Store Identity
  const [storeName, setStoreName] = useState("Zay Store");
  const [defaultCurrency, setDefaultCurrency] = useState("usd");
  const [storeHydrated, setStoreHydrated] = useState(false);

  useEffect(() => {
    if (existingStore && !storeHydrated) {
      setStoreName(existingStore.name || "Zay Store");
      setDefaultCurrency(existingStore.defaultCurrencyCode || "usd");
      setStoreHydrated(true);
    }
  }, [existingStore, storeHydrated]);

  // Step 2 — Optional New Region
  const [addingRegion, setAddingRegion] = useState(false);
  const [regionName, setRegionName] = useState("");
  const [regionCurrency, setRegionCurrency] = useState("mmk");
  const [regionCountry, setRegionCountry] = useState("mm");

  // Step 3 — Optional Starter Product
  const [productTitle, setProductTitle] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [productSku, setProductSku] = useState("");

  const createProductMutation = useMutation({
    mutationFn: productsApi.create,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.all() });
      toast({ type: "success", title: "First product published" });
    },
    onError: (err) => {
      toast({
        type: "error",
        title: "Could not create product",
        description: getErrorMessage(err),
      });
    },
  });

  function finishOnboarding() {
    window.localStorage.setItem(ONBOARDING_COMPLETED_KEY, "true");
    navigate("/", { replace: true });
  }

  async function handleSaveStore(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = storeName.trim();
    if (!trimmedName) {
      toast({ type: "error", title: "Enter a store name" });
      return;
    }

    const supported = Array.from(
      new Set([
        defaultCurrency,
        ...(existingStore?.supportedCurrencyCodes ?? ["usd", "mmk"]),
      ]),
    );

    await updateStoreMutation.mutateAsync({
      name: trimmedName,
      defaultCurrencyCode: defaultCurrency,
      supportedCurrencyCodes: supported,
      defaultRegionId: existingStore?.defaultRegionId ?? regions[0]?.id ?? null,
      defaultSalesChannelId:
        existingStore?.defaultSalesChannelId ??
        channels.find((c) => c.isDefault)?.id ??
        channels[0]?.id ??
        null,
      defaultLocationId: existingStore?.defaultLocationId ?? null,
    });
    setStep(1);
  }

  async function handleCreateRegion(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = regionName.trim();
    if (!trimmed) {
      toast({ type: "error", title: "Enter a region name" });
      return;
    }
    const preset = COUNTRY_PRESETS[regionCountry] ?? {
      iso2: regionCountry,
      name: regionCountry.toUpperCase(),
    };
    await createRegionMutation.mutateAsync({
      payload: {
        name: trimmed,
        currencyCode: regionCurrency,
        taxInclusive: false,
        automaticTaxes: true,
        countries: [{ iso2: preset.iso2, name: preset.name, displayName: preset.name }],
      },
    });
    setRegionName("");
    setAddingRegion(false);
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    const title = productTitle.trim();
    if (!title) {
      finishOnboarding();
      return;
    }

    const parsedPrice = Number(productPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      toast({ type: "error", title: "Enter a valid price" });
      return;
    }

    const decimals = getCurrencyDecimals(defaultCurrency);
    const minorAmount = Math.round(parsedPrice * 10 ** decimals);
    const defaultChannel = channels.find((c) => c.isDefault) ?? channels[0];

    await createProductMutation.mutateAsync({
      title,
      subtitle: null,
      description: null,
      thumbnail: null,
      status: "published",
      collectionId: null,
      salesChannelIds: defaultChannel ? [defaultChannel.id] : [],
      variants: [
        {
          title: "Default",
          sku: productSku.trim() || null,
          prices: [{ currencyCode: defaultCurrency, amount: minorAmount }],
        },
      ],
    });
    finishOnboarding();
  }

  const priceUnitHint =
    getCurrencyDecimals(defaultCurrency) === 0
      ? `Whole amount in ${defaultCurrency.toUpperCase()} (e.g. 25000)`
      : `Major amount in ${defaultCurrency.toUpperCase()} (e.g. 29.99)`;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8 sm:px-6 sm:py-12">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ZayLogo size={36} />
            <div>
              <p className="text-sm font-semibold text-slate-900">Store Setup</p>
              <p className="text-xs text-slate-500">
                Step {step + 1} of {STEPS.length}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={finishOnboarding}
            className="cursor-pointer text-xs font-medium text-slate-500 transition hover:text-slate-900"
          >
            Skip setup →
          </button>
        </div>

        <ol className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Onboarding steps">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const done = idx < step;
            const active = idx === step;
            return (
              <li key={s.key} className="space-y-1.5">
                <div
                  className={
                    idx <= step
                      ? "h-1.5 w-full rounded-full bg-slate-900 transition-colors"
                      : "h-1.5 w-full rounded-full bg-slate-200 transition-colors"
                  }
                />
                <div className="flex items-center gap-1.5 text-xs">
                  <span
                    className={
                      done || active
                        ? "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white"
                        : "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-500"
                    }
                  >
                    {done ? <Check className="h-2.5 w-2.5" /> : <Icon className="h-2.5 w-2.5" />}
                  </span>
                  <span
                    className={
                      active
                        ? "truncate font-semibold text-slate-900"
                        : done
                          ? "truncate font-medium text-slate-700"
                          : "truncate text-slate-400"
                    }
                  >
                    {s.title}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>

        {step === 0 && (
          <Card className="space-y-6">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                <Sparkles className="h-3 w-3" />
                Welcome to Zay Commerce
              </div>
              <h1 className="pt-1 text-xl font-semibold tracking-tight text-slate-900">
                Name your store
              </h1>
              <p className="text-xs text-slate-500">
                Your store name and default currency are shown automatically on your storefront.
              </p>
            </div>

            <form onSubmit={(e) => void handleSaveStore(e)} className="space-y-4">
              <Field label="Store Name" required>
                <Input
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Acme Essentials"
                />
              </Field>

              <Field label="Default Currency">
                <Select
                  ariaLabel="Default Currency"
                  value={defaultCurrency}
                  onValueChange={setDefaultCurrency}
                  options={CURRENCY_OPTIONS}
                />
              </Field>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  disabled={updateStoreMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {updateStoreMutation.isPending ? "Saving..." : "Continue"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </Card>
        )}

        {step === 1 && (
          <Card className="space-y-6">
            <div className="space-y-1">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                Regions &amp; currencies
              </h1>
              <p className="text-xs text-slate-500">
                Regions control where you ship, tax rules, and storefront currency selection.
              </p>
            </div>

            <div className="space-y-2.5">
              {regions.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                  No regions configured yet. Add your first region below.
                </p>
              ) : (
                regions.map((region) => (
                  <div
                    key={region.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{region.name}</p>
                      <p className="text-xs text-slate-500">
                        {region.countries.map((c) => c.displayName).join(", ") || "All countries"}
                      </p>
                    </div>
                    <Badge variant="accent">{region.currencyCode.toUpperCase()}</Badge>
                  </div>
                ))
              )}
            </div>

            {addingRegion ? (
              <form
                onSubmit={(e) => void handleCreateRegion(e)}
                className="space-y-3 rounded-2xl bg-slate-50 p-4"
              >
                <p className="text-xs font-semibold text-slate-900">Add a region</p>
                <Field label="Region Name" required>
                  <Input
                    value={regionName}
                    onChange={(e) => setRegionName(e.target.value)}
                    placeholder="Southeast Asia"
                    className="bg-white"
                  />
                </Field>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Currency">
                    <Select
                      ariaLabel="Region currency"
                      value={regionCurrency}
                      onValueChange={setRegionCurrency}
                      options={CURRENCY_OPTIONS}
                      className="bg-white"
                    />
                  </Field>
                  <Field label="Primary Country">
                    <Select
                      ariaLabel="Primary Country"
                      value={regionCountry}
                      onValueChange={setRegionCountry}
                      options={COUNTRY_OPTIONS}
                      className="bg-white"
                    />
                  </Field>
                </div>
                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setAddingRegion(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={createRegionMutation.isPending}
                  >
                    {createRegionMutation.isPending ? "Adding..." : "Add Region"}
                  </Button>
                </div>
              </form>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAddingRegion(true)}
              >
                + Add another region
              </Button>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setStep(0)}
                className="w-full sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <Button
                type="button"
                onClick={() => setStep(2)}
                className="w-full sm:w-auto"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        )}

        {step === 2 && (
          <Card className="space-y-6">
            <div className="space-y-1">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                Add your first product
              </h1>
              <p className="text-xs text-slate-500">
                Publish a quick starter product right now, or skip and add products later.
              </p>
            </div>

            <form onSubmit={(e) => void handleCreateProduct(e)} className="space-y-4">
              <Field label="Product Title">
                <Input
                  value={productTitle}
                  onChange={(e) => setProductTitle(e.target.value)}
                  placeholder="Classic Cotton T-Shirt"
                />
              </Field>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label={`Price (${defaultCurrency.toUpperCase()})`} hint={priceUnitHint}>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={productPrice}
                    onChange={(e) => setProductPrice(e.target.value)}
                    placeholder={getCurrencyDecimals(defaultCurrency) === 0 ? "25000" : "29.99"}
                  />
                </Field>
                <Field label="SKU (optional)">
                  <Input
                    value={productSku}
                    onChange={(e) => setProductSku(e.target.value)}
                    placeholder="TSHIRT-001"
                  />
                </Field>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setStep(1)}
                  className="w-full sm:w-auto"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Button>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={finishOnboarding}
                    className="w-full sm:w-auto"
                  >
                    Skip to Dashboard
                  </Button>
                  <Button
                    type="submit"
                    disabled={createProductMutation.isPending}
                    className="w-full sm:w-auto"
                  >
                    {createProductMutation.isPending
                      ? "Publishing..."
                      : productTitle.trim()
                        ? "Publish & Finish"
                        : "Finish Setup"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
