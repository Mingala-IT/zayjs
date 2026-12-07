import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogModal,
  DialogTitle,
  DialogTrigger,
  Drawer,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ToastProvider,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  useToast,
} from "../src/index.js";

function ToastHarness() {
  const { toast } = useToast();
  return (
    <Button onClick={() => toast({ type: "success", title: "Saved", description: "All good" })}>
      Notify
    </Button>
  );
}

function StandardizedToastHarness() {
  const { toast } = useToast();
  return (
    <div>
      <Button
        onClick={() => {
          toast.success("Product created successfully.");
          toast.success("Product created successfully.");
        }}
      >
        Trigger Duplicate Success
      </Button>
      <Button
        onClick={() =>
          toast.error("Unable to delete product.", {
            description: "Please try again.",
          })
        }
      >
        Trigger Error
      </Button>
      <Button
        onClick={() => {
          void toast.promise(Promise.resolve("ok"), {
            loading: "Saving changes...",
            success: "Changes saved successfully.",
            error: "Unable to save changes.",
          });
        }}
      >
        Trigger Promise Success
      </Button>
      <Button
        onClick={() => {
          void toast
            .promise(Promise.reject(new Error("boom")), {
              loading: "Publishing product...",
              success: "Product published successfully.",
              error: "Unable to publish product.",
            })
            .catch(() => {});
        }}
      >
        Trigger Promise Error
      </Button>
    </div>
  );
}

describe("ZayUI Phase 2 Overlays, Navigation & Feedback", () => {
  it("opens and closes composable Dialog via trigger and Escape key, and preserves DialogModal", async () => {
    const user = userEvent.setup();
    const onModalClose = vi.fn();

    const { unmount } = render(
      <Dialog>
        <DialogTrigger>Open Dialog</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Profile</DialogTitle>
            <DialogDescription>Update your account details</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>,
    );

    await user.click(screen.getByRole("button", { name: "Open Dialog" }));
    expect(await screen.findByRole("heading", { name: "Edit Profile" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    unmount();

    render(
      <DialogModal open onClose={onModalClose} ariaLabel="Legacy Modal">
        <p>Legacy body</p>
      </DialogModal>,
    );
    expect(screen.getByRole("dialog", { name: "Legacy Modal" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(onModalClose).toHaveBeenCalled();
  });

  it("renders AlertDialog and Drawer with configurable side", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onConfirm = vi.fn();

    const { unmount } = render(
      <AlertDialog>
        <AlertDialogTrigger>Delete Item</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm deletion</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="danger" onClick={onConfirm}>
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>,
    );

    await user.click(screen.getByRole("button", { name: "Delete Item" }));
    expect(await screen.findByRole("alertdialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    unmount();

    render(
      <Drawer open onClose={onClose} title="Filters" side="left">
        <p>Filter content</p>
      </Drawer>,
    );
    expect(screen.getByRole("dialog", { name: "Filters" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close drawer" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("opens Popover, Tooltip, and DropdownMenu items", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <TooltipProvider delay={0}>
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover details</PopoverContent>
        </Popover>

        <Tooltip>
          <TooltipTrigger>Hover me</TooltipTrigger>
          <TooltipContent>Helpful tip</TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={onSelect}>Duplicate</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TooltipProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Open Popover" }));
    expect(await screen.findByText("Popover details")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Actions" }));
    const item = await screen.findByRole("menuitem", { name: "Duplicate" });
    await user.click(item);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("switches Tabs, toggles Accordion and Collapsible, and displays Alert + Toast", async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <Tabs defaultValue="general">
          <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
          </TabsList>
          <TabsContent value="general">General Panel</TabsContent>
          <TabsContent value="security">Security Panel</TabsContent>
        </Tabs>

        <Accordion>
          <AccordionItem value="faq-1">
            <AccordionTrigger>Shipping time</AccordionTrigger>
            <AccordionContent>2-3 business days</AccordionContent>
          </AccordionItem>
        </Accordion>

        <Collapsible>
          <CollapsibleTrigger>More options</CollapsibleTrigger>
          <CollapsibleContent>Advanced settings</CollapsibleContent>
        </Collapsible>

        <Alert variant="warning" title="Low stock">
          Only 2 items left
        </Alert>

        <ToastHarness />
      </ToastProvider>,
    );

    expect(screen.getByText("General Panel")).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Security" }));
    expect(screen.getByText("Security Panel")).toBeVisible();

    await user.click(screen.getByRole("button", { name: /Shipping time/ }));
    expect(screen.getByText("2-3 business days")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "More options" }));
    expect(screen.getByText("Advanced settings")).toBeVisible();

    expect(screen.getByRole("alert")).toHaveTextContent("Low stock");

    await user.click(screen.getByRole("button", { name: "Notify" }));
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });

  it("supports toast.success, toast.error, deduplication, and toast.promise lifecycle", async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <StandardizedToastHarness />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Trigger Duplicate Success" }));
    const successItems = await screen.findAllByText("Product created successfully.");
    expect(successItems).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Trigger Error" }));
    const errorTitle = await screen.findByText("Unable to delete product.");
    expect(errorTitle.closest('[role="alert"]')).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Trigger Promise Success" }));
    expect(await screen.findByText("Changes saved successfully.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Trigger Promise Error" }));
    expect(await screen.findByText("Unable to publish product.")).toBeInTheDocument();
  });
});
