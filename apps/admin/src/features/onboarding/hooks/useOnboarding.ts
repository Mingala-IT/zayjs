import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrencyDecimals, toMinorAmount } from "@zay/utils";
import { useToast } from "@zay/ui";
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
import { COUNTRY_PRESETS, ONBOARDING_COMPLETED_KEY } from "../constants/onboarding.constants";

/** Creates the optional starter product published during onboarding. */
export function useCreateOnboardingProduct() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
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
}

/** Full state + side-effects for the 3-step onboarding wizard. */
export function useOnboarding() {
  const navigate = useNavigate();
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

  const createProductMutation = useCreateOnboardingProduct();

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

    const minorAmount = toMinorAmount(parsedPrice, defaultCurrency);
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

  return {
    step,
    setStep,
    regions,
    updateStoreMutation,
    createRegionMutation,
    createProductMutation,
    storeName,
    setStoreName,
    defaultCurrency,
    setDefaultCurrency,
    addingRegion,
    setAddingRegion,
    regionName,
    setRegionName,
    regionCurrency,
    setRegionCurrency,
    regionCountry,
    setRegionCountry,
    productTitle,
    setProductTitle,
    productPrice,
    setProductPrice,
    productSku,
    setProductSku,
    finishOnboarding,
    handleSaveStore,
    handleCreateRegion,
    handleCreateProduct,
    priceUnitHint,
  };
}
