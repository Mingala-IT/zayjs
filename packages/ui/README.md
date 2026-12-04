# ZayUI (`@zay/ui`)

Accessible, composable **React 19 UI library** powered by **Base UI** (`@base-ui/react`) and **Tailwind CSS v4**.

ZayUI serves as the UI foundation for ZayJS Admin, Storefront, and standalone React applications.

---

## Installation & Requirements

- **React**: `>= 19.0.0`
- **React DOM**: `>= 19.0.0`
- **Tailwind CSS**: v4 (or compatible utility setup)

```bash
pnpm add @zay/ui
```

### Tailwind CSS v4 Setup (`@source` Required)

Tailwind v4 must scan `@zay/ui` source/dist files so utility classes used inside components are generated in your app CSS:

```css
@import "tailwindcss";
/* In a monorepo pointing to workspace source: */
@source "../../../packages/ui/src";
/* Or when installed from npm: */
/* @source "../node_modules/@zay/ui/dist"; */
```

Import the CSS design tokens in your app entry to enable theming and `.dark` / `[data-theme="dark"]` overrides:

```ts
import "@zay/ui/tokens.css";
```

---

## Package Export Structure

ZayUI exposes both a root entrypoint and category subpaths:

```ts
import { Button, Input, Badge, Card } from "@zay/ui";
import { Button, Select, Checkbox, Switch } from "@zay/ui/primitives";
import { Dialog, AlertDialog, Drawer, DropdownMenu } from "@zay/ui/overlays";
import { Field, Form, NumberInput, Combobox, DatePicker } from "@zay/ui/forms";
import { Table, DataTable, Pagination, Avatar, Progress } from "@zay/ui/data-display";
import { Card, PageHeader, Sidebar, Tabs, Accordion } from "@zay/ui/layout";
import { Alert, ToastProvider, useToast, Spinner } from "@zay/ui/feedback";
import { PriceDisplay, CurrencyInput, ProductCard, OrderTimeline } from "@zay/ui/commerce";
```

---

## Component Catalogue

### Primitives (`@zay/ui/primitives`)
- `Button` (`variant`: `primary | secondary | outline | ghost | danger | link`, `size`: `sm | md | lg`, `loading`)
- `IconButton` (requires `aria-label`)
- `Input` & `Textarea` (`size`: `sm | md | lg`, `invalid`)
- `Label` (`required`)
- `Separator` (`horizontal | vertical`)
- `Checkbox` (controlled & uncontrolled, `indeterminate`, `invalid`)
- `RadioGroup` & `RadioGroupItem` (keyboard arrow navigation, `horizontal | vertical`)
- `Switch` (controlled & uncontrolled, `size`: `sm | md`)
- `Select`, `SelectGroup`, `SelectItem` (controlled & uncontrolled, supports `options` prop or composable children)

### Overlays (`@zay/ui/overlays`)
- `Dialog`, `DialogTrigger`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogClose`, plus backward-compatible `DialogModal`
- `AlertDialog`, `AlertDialogTrigger`, `AlertDialogContent`, `AlertDialogHeader`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogFooter`, `AlertDialogAction`, `AlertDialogCancel`
- `Drawer` (`side`: `left | right | top | bottom`, controlled & uncontrolled)
- `Popover`, `PopoverTrigger`, `PopoverContent`, `PopoverClose`
- `TooltipProvider`, `Tooltip`, `TooltipTrigger`, `TooltipContent`
- `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuSeparator`, `DropdownMenuLabel`
- `ContextMenu`, `ContextMenuTrigger`, `ContextMenuContent`, `ContextMenuItem`, `ContextMenuSeparator`

### Forms (`@zay/ui/forms`)
- `Field` (accessible label, description/hint, error message)
- `Form` (Base UI form validation wrapper)
- `NumberInput` (`min`, `max`, `step`, increment/decrement controls)
- `Combobox` (searchable filterable dropdown)
- `DatePicker` & `DateRangePicker` (built on native `<input type="date">` for reliable mobile and desktop picker behavior)

### Data Display (`@zay/ui/data-display`)
- `Badge` (`neutral | success | accent | warning | danger | outline`)
- `Avatar` (`src`, `alt`, `fallback`, `size`: `sm | md | lg`)
- `Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`
- `DataTable` (typed columns, client-side sorting or controlled server-side sorting via `sort` + `onSortChange`, keyboard-accessible rows, loading skeleton, pagination)
- `Pagination`
- `Progress`
- `Skeleton` (`default | circular | text`)

### Layout (`@zay/ui/layout`)
- `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`
- `PageHeader` & `EmptyState`
- `Sidebar`, `SidebarHeader`, `SidebarContent`, `SidebarFooter`, `SidebarGroup`, `SidebarItem`
- `ScrollArea`
- `Breadcrumb`, `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`, `BreadcrumbSeparator`
- `StatCard`
- `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`
- `Accordion`, `AccordionItem`, `AccordionTrigger`, `AccordionContent`
- `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent`

### Feedback (`@zay/ui/feedback`)
- `Alert` (`info | success | warning | danger`)
- `ToastProvider` & `useToast` (`success | error | warning | info`, 6 viewport positions)
- `Spinner` (`xs | sm | md | lg`, `role="status"`)

### Commerce (`@zay/ui/commerce`)
Prop-driven commerce components composed from ZayUI primitives (zero business logic):
- `ProductCard`, `ProductSelector`, `ProductVariantSelector`, `WarehouseSelector`
- `PriceDisplay`, `DiscountBadge`, `CurrencyInput`
- `StatusBadge`, `OrderStatus`, `PaymentStatus`, `InventoryStatus`, `StockIndicator`, `OrderTimeline`

---

## API Conventions & Theming

- **Customization**: Every component accepts `className` merged via `cn()` (`clsx` + `tailwind-merge`).
- **Dark Mode**: Components include `dark:` variants and `@zay/ui/tokens.css` defines `:root` and `.dark` / `[data-theme="dark"]` CSS custom properties.
- **Controlled & Uncontrolled**: Interactive inputs and overlays accept both `value`/`checked`/`open` and `defaultValue`/`defaultChecked`/`defaultOpen`.

## Accessibility

- Interactive primitives, overlays, and menus are built on `@base-ui/react` with WAI-ARIA roles, focus management, and keyboard navigation (`Escape`, arrow keys, `Tab`).
- Status indicators always pair color with explicit text labels and accessible attributes.

## Verification

```bash
pnpm --filter @zay/ui typecheck
pnpm --filter @zay/ui test
pnpm --filter @zay/ui build
```
