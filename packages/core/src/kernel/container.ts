import {
  allCoreTables,
  coreLinks,
  createRemoteQuery,
  InMemoryCampaignRepository,
  InMemoryCartRepository,
  InMemoryCatalogExtRepository,
  InMemoryCustomerRepository,
  InMemoryFulfillmentRepository,
  InMemoryIdempotencyRepository,
  InMemoryInventoryRepository,
  InMemoryOrderExtRepository,
  InMemoryOrderRepository,
  InMemoryOutboxRepository,
  InMemoryPaymentRepository,
  InMemoryPlatformRepository,
  InMemoryPricingRepository,
  InMemoryProductRepository,
  InMemoryPromotionRepository,
  InMemoryRbacRepository,
  InMemoryRegionRepository,
  InMemorySalesChannelRepository,
  InMemoryShippingRepository,
  InMemoryStockLocationRepository,
  InMemoryTaxRepository,
  InMemoryUserInviteRepository,
  InMemoryWebhookRepository,
  InMemoryWorkflowExecutionRepository,
  LinkRegistry,
  PostgresCampaignRepository,
  PostgresCartRepository,
  PostgresCatalogExtRepository,
  PostgresCustomerRepository,
  PostgresFulfillmentRepository,
  PostgresIdempotencyRepository,
  PostgresInventoryRepository,
  PostgresLinkStore,
  PostgresOrderExtRepository,
  PostgresOrderRepository,
  PostgresOutboxRepository,
  PostgresPaymentRepository,
  PostgresPlatformRepository,
  PostgresPricingRepository,
  PostgresProductRepository,
  PostgresPromotionRepository,
  PostgresRbacRepository,
  PostgresRegionRepository,
  PostgresSalesChannelRepository,
  PostgresShippingRepository,
  PostgresStockLocationRepository,
  PostgresTaxRepository,
  PostgresUserInviteRepository,
  PostgresWebhookRepository,
  PostgresWorkflowExecutionRepository,
  type CampaignRepository,
  type CatalogExtRepository,
  type IdempotencyRepository,
  type LinkStore,
  type OrderExtRepository,
  type OutboxRepository,
  type RbacRepository,
  type RemoteQueryEngine,
  type WebhookRepository,
  type WorkflowExecutionRepository,
  type ZayDbClient,
} from "@zay/db";
import type { WorkerMode } from "@zay/config";
import type {
  CacheStore,
  CronQueueAdapter,
  OutboxQueueAdapter,
  RateLimitStore,
  ZayConfig,
} from "@zay/types";
import { CronScheduler } from "../cron/scheduler.js";
import { DurableEventBus, type WebhookFetchFn } from "../events/durable-event-bus.js";
import { LocalOutboxQueue } from "../events/local-outbox-queue.js";
import { InMemoryCacheStore } from "../http/cache.js";
import { InMemoryRateLimitStore } from "../http/middleware/rate-limit.js";
import { CartService } from "../modules/cart/service.js";
import { CustomerService } from "../modules/customer/service.js";
import { FulfillmentService } from "../modules/fulfillment/service.js";
import { ShippingService } from "../modules/fulfillment/shipping-service.js";
import { InventoryService } from "../modules/inventory/service.js";
import { OrderService } from "../modules/order/service.js";
import { PaymentService } from "../modules/payment/service.js";
import { PlatformService } from "../modules/platform/service.js";
import { PricingService } from "../modules/pricing/service.js";
import { ProductService } from "../modules/product/service.js";
import { PromotionService } from "../modules/promotion/service.js";
import { RegionService } from "../modules/region/service.js";
import { SalesChannelService } from "../modules/sales-channel/service.js";
import { StockLocationService } from "../modules/stock-location/service.js";
import { DatabaseTaxProvider, TaxService } from "../modules/tax/service.js";
import { UserInviteService } from "../modules/users/service.js";
import { BasicSearchProvider } from "../providers/defaults/basic-search.provider.js";
import { ConsoleNotificationProvider } from "../providers/defaults/console-notification.provider.js";
import { FlatRateFulfillmentProvider } from "../providers/defaults/flat-rate-fulfillment.provider.js";
import { FlatRateTaxProvider } from "../providers/defaults/flat-rate-tax.provider.js";
import { LocalDiskStorageProvider } from "../providers/defaults/local-disk-storage.provider.js";
import { ManualPaymentProvider } from "../providers/defaults/manual-payment.provider.js";
import { ProviderRegistry } from "../providers/registry.js";
import { RbacService } from "../rbac/rbac-service.js";
import { WorkflowEngine } from "../workflow/engine.js";
import { buildCompleteCartWorkflow } from "../workflows/complete-cart.workflow.js";
import { buildCreateProductsWorkflow } from "../workflows/create-products.workflow.js";
import {
  buildCreateOrderClaimWorkflow,
  buildCreateOrderExchangeWorkflow,
} from "../workflows/exchange-and-claim.workflows.js";
import {
  buildCreateFulfillmentWorkflow,
  buildRefundPaymentWorkflow,
  buildShipFulfillmentWorkflow,
} from "../workflows/fulfill-and-refund.workflows.js";

export interface ZayCoreModules {
  region: RegionService;
  salesChannel: SalesChannelService;
  product: ProductService;
  pricing: PricingService;
  stockLocation: StockLocationService;
  inventory: InventoryService;
  customer: CustomerService;
  promotion: PromotionService;
  cart: CartService;
  payment: PaymentService;
  fulfillment: FulfillmentService;
  shipping: ShippingService;
  tax: TaxService;
  users: UserInviteService;
  order: OrderService;
  platform: PlatformService;
}

export interface ZayCoreWorkflows {
  createProducts: ReturnType<typeof buildCreateProductsWorkflow>;
  completeCart: ReturnType<typeof buildCompleteCartWorkflow>;
  createFulfillment: ReturnType<typeof buildCreateFulfillmentWorkflow>;
  shipFulfillment: ReturnType<typeof buildShipFulfillmentWorkflow>;
  refundPayment: ReturnType<typeof buildRefundPaymentWorkflow>;
  createOrderExchange: ReturnType<typeof buildCreateOrderExchangeWorkflow>;
  createOrderClaim: ReturnType<typeof buildCreateOrderClaimWorkflow>;
}

export interface KernelContainerOptions {
  dbClient?: ZayDbClient<Record<string, unknown>>;
  linkStore?: LinkStore;
  rbacRepo?: RbacRepository;
  silentNotifications?: boolean;
  webhookFetcher?: WebhookFetchFn;
  /** Replica role: `"all"` (default), `"web"` (HTTP only), or `"worker"` (background workers). */
  workerMode?: WorkerMode;
  /** Optional custom queue adapter (defaults to `LocalOutboxQueue`). */
  outboxQueueAdapter?: OutboxQueueAdapter;
  /** Optional custom cron adapter (defaults to `LocalCronAdapter`). */
  cronAdapter?: CronQueueAdapter;
  /** Optional custom rate limit store (defaults to `InMemoryRateLimitStore`). */
  rateLimitStore?: RateLimitStore;
  /** Optional custom cache store (defaults to `InMemoryCacheStore`). */
  cacheStore?: CacheStore;
}

export interface KernelContainer {
  providers: ProviderRegistry;
  workflows: WorkflowEngine;
  coreWorkflows: ZayCoreWorkflows;
  events: DurableEventBus;
  cron: CronScheduler;
  rateLimitStore: RateLimitStore;
  cacheStore: CacheStore;
  queueMode: string;
  runtimeHealthChecks: Array<() => Promise<void>>;
  runtimeShutdownHooks: Array<() => Promise<void>>;
  workerMode: WorkerMode;
  rbac: RbacService;
  linkRegistry: LinkRegistry;
  remoteQuery: RemoteQueryEngine;
  modules: ZayCoreModules;
  tables: Record<string, unknown>;
  publicPluginConfig: Record<string, Record<string, unknown>>;
  idempotencyRepo: IdempotencyRepository;
  workflowExecutionRepo: WorkflowExecutionRepository;
  outboxRepo: OutboxRepository;
  webhookRepo: WebhookRepository;
  rbacRepo: RbacRepository;
  catalogExtRepo: CatalogExtRepository;
  campaignRepo: CampaignRepository;
  orderExtRepo: OrderExtRepository;
}

export function createKernelContainer(
  config: ZayConfig,
  options: KernelContainerOptions,
): KernelContainer {
  const db = options.dbClient?.db;

  const idempotencyRepo: IdempotencyRepository = db
    ? new PostgresIdempotencyRepository(db)
    : new InMemoryIdempotencyRepository();
  const workflowExecutionRepo: WorkflowExecutionRepository = db
    ? new PostgresWorkflowExecutionRepository(db)
    : new InMemoryWorkflowExecutionRepository();
  const outboxRepo: OutboxRepository = db
    ? new PostgresOutboxRepository(db)
    : new InMemoryOutboxRepository();
  const webhookRepo: WebhookRepository = db
    ? new PostgresWebhookRepository(db)
    : new InMemoryWebhookRepository();
  const rbacRepo: RbacRepository =
    options.rbacRepo ??
    (db ? new PostgresRbacRepository(db) : new InMemoryRbacRepository());
  const catalogExtRepo: CatalogExtRepository = db
    ? new PostgresCatalogExtRepository(db)
    : new InMemoryCatalogExtRepository();
  const campaignRepo: CampaignRepository = db
    ? new PostgresCampaignRepository(db)
    : new InMemoryCampaignRepository();
  const orderExtRepo: OrderExtRepository = db
    ? new PostgresOrderExtRepository(db)
    : new InMemoryOrderExtRepository();

  const workerMode: WorkerMode = options.workerMode ?? "all";
  const runWorker = workerMode !== "web";

  const outboxQueueAdapter: OutboxQueueAdapter =
    options.outboxQueueAdapter ?? new LocalOutboxQueue();
  const rateLimitStore: RateLimitStore =
    options.rateLimitStore ?? new InMemoryRateLimitStore();
  const cacheStore: CacheStore = options.cacheStore ?? new InMemoryCacheStore();
  const queueMode = options.outboxQueueAdapter ? "custom" : "local";
  const runtimeHealthChecks: Array<() => Promise<void>> = [];
  const runtimeShutdownHooks: Array<() => Promise<void>> = [];

  const providers = new ProviderRegistry();
  const workflows = new WorkflowEngine(workflowExecutionRepo);
  const events = new DurableEventBus({
    outboxRepo,
    webhookRepo,
    fetcher: options.webhookFetcher,
    queueAdapter: outboxQueueAdapter,
    runWorker,
  });
  const cron = new CronScheduler({
    adapter: options.cronAdapter,
    runWorker,
  });

  cron.schedule("zay:outbox-sweep", "* * * * *", async () => {
    await events.flush(50);
  });
  cron.schedule("zay:workflow-recovery", "*/5 * * * *", async () => {
    await workflows.recoverStaleRuns(5 * 60_000);
  });

  const rbac = new RbacService(rbacRepo);

  const flatTaxFallback = new FlatRateTaxProvider(
    config.providerOptions?.flatRateTaxRate,
  );
  const taxService = new TaxService(
    db ? new PostgresTaxRepository(db) : new InMemoryTaxRepository(),
  );

  // Register built-in zero-plugin providers early so domain services can resolve them
  providers.register("payment", new ManualPaymentProvider());
  providers.register(
    "fulfillment",
    new FlatRateFulfillmentProvider(config.providerOptions?.flatRateShippingAmount),
  );
  providers.register("tax", new DatabaseTaxProvider(taxService, flatTaxFallback));
  providers.register("tax", flatTaxFallback);
  providers.register(
    "storage",
    new LocalDiskStorageProvider(config.providerOptions?.localStorageDir),
  );
  providers.register(
    "notification",
    new ConsoleNotificationProvider(options.silentNotifications ?? false),
  );
  providers.register("search", new BasicSearchProvider());

  const publicPluginConfig: Record<string, Record<string, unknown>> = {};

  const resolvedLinkStore =
    options.linkStore ?? (db ? new PostgresLinkStore(db) : undefined);

  const linkRegistry = new LinkRegistry(resolvedLinkStore);
  for (const link of coreLinks) {
    linkRegistry.register(link);
  }

  const remoteQuery = createRemoteQuery(linkRegistry);
  const tables: Record<string, unknown> = { ...allCoreTables };

  const regionService = new RegionService(
    db ? new PostgresRegionRepository(db) : new InMemoryRegionRepository(),
    events,
  );
  const salesChannelService = new SalesChannelService(
    db ? new PostgresSalesChannelRepository(db) : new InMemorySalesChannelRepository(),
    events,
  );
  const productService = new ProductService(
    db ? new PostgresProductRepository(db) : new InMemoryProductRepository(),
    events,
  );
  const pricingService = new PricingService(
    db ? new PostgresPricingRepository(db) : new InMemoryPricingRepository(),
  );
  const stockLocationService = new StockLocationService(
    db ? new PostgresStockLocationRepository(db) : new InMemoryStockLocationRepository(),
    events,
  );
  const inventoryService = new InventoryService(
    db ? new PostgresInventoryRepository(db) : new InMemoryInventoryRepository(),
    events,
  );
  const customerService = new CustomerService(
    db ? new PostgresCustomerRepository(db) : new InMemoryCustomerRepository(),
    events,
  );
  const promotionService = new PromotionService(
    db ? new PostgresPromotionRepository(db) : new InMemoryPromotionRepository(),
  );
  const shippingService = new ShippingService(
    db ? new PostgresShippingRepository(db) : new InMemoryShippingRepository(),
    linkRegistry,
  );
  const cartService = new CartService({
    repo: db ? new PostgresCartRepository(db) : new InMemoryCartRepository(),
    regionService,
    productService,
    pricingService,
    promotionService,
    shippingService,
    linkRegistry,
    providers,
    events,
  });
  const paymentService = new PaymentService(
    db ? new PostgresPaymentRepository(db) : new InMemoryPaymentRepository(),
    providers,
    events,
  );
  const fulfillmentService = new FulfillmentService(
    db ? new PostgresFulfillmentRepository(db) : new InMemoryFulfillmentRepository(),
    providers,
    events,
    inventoryService,
    linkRegistry,
  );
  const userInviteService = new UserInviteService(
    db ? new PostgresUserInviteRepository(db) : new InMemoryUserInviteRepository(),
  );
  const orderService = new OrderService(
    db ? new PostgresOrderRepository(db) : new InMemoryOrderRepository(),
    events,
  );
  const platformService = new PlatformService(
    db ? new PostgresPlatformRepository(db) : new InMemoryPlatformRepository(),
  );

  const modules: ZayCoreModules = {
    region: regionService,
    salesChannel: salesChannelService,
    product: productService,
    pricing: pricingService,
    stockLocation: stockLocationService,
    inventory: inventoryService,
    customer: customerService,
    promotion: promotionService,
    cart: cartService,
    payment: paymentService,
    fulfillment: fulfillmentService,
    shipping: shippingService,
    tax: taxService,
    users: userInviteService,
    order: orderService,
    platform: platformService,
  };

  const coreWorkflows: ZayCoreWorkflows = {
    createProducts: buildCreateProductsWorkflow({
      productService,
      pricingService,
      salesChannelService,
      linkRegistry,
      events,
    }),
    completeCart: buildCompleteCartWorkflow({
      cartService,
      inventoryService,
      stockLocationService,
      paymentService,
      orderService,
      promotionService,
      linkRegistry,
      providers,
      events,
    }),
    createFulfillment: buildCreateFulfillmentWorkflow({
      orderService,
      fulfillmentService,
      linkRegistry,
      events,
      inventoryService,
      stockLocationService,
    }),
    shipFulfillment: buildShipFulfillmentWorkflow({
      fulfillmentService,
    }),
    refundPayment: buildRefundPaymentWorkflow({
      orderService,
      paymentService,
      linkRegistry,
      events,
    }),
    createOrderExchange: buildCreateOrderExchangeWorkflow({
      orderService,
      orderExtRepo,
      productService,
      pricingService,
      regionService,
      inventoryService,
      stockLocationService,
      paymentService,
      fulfillmentService,
      linkRegistry,
      events,
    }),
    createOrderClaim: buildCreateOrderClaimWorkflow({
      orderService,
      orderExtRepo,
      productService,
      pricingService,
      regionService,
      inventoryService,
      stockLocationService,
      paymentService,
      fulfillmentService,
      linkRegistry,
      events,
    }),
  };

  workflows.registerWorkflow(coreWorkflows.createProducts);
  workflows.registerWorkflow(coreWorkflows.completeCart);
  workflows.registerWorkflow(coreWorkflows.createFulfillment);
  workflows.registerWorkflow(coreWorkflows.shipFulfillment);
  workflows.registerWorkflow(coreWorkflows.refundPayment);
  workflows.registerWorkflow(coreWorkflows.createOrderExchange);
  workflows.registerWorkflow(coreWorkflows.createOrderClaim);

  return {
    providers,
    workflows,
    coreWorkflows,
    events,
    cron,
    rateLimitStore,
    cacheStore,
    queueMode,
    runtimeHealthChecks,
    runtimeShutdownHooks,
    workerMode,
    rbac,
    linkRegistry,
    remoteQuery,
    modules,
    tables,
    publicPluginConfig,
    idempotencyRepo,
    workflowExecutionRepo,
    outboxRepo,
    webhookRepo,
    rbacRepo,
    catalogExtRepo,
    campaignRepo,
    orderExtRepo,
  };
}
