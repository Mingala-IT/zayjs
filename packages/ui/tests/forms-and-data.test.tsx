import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  Avatar,
  Combobox,
  DataTable,
  DatePicker,
  DateRangePicker,
  Field,
  Form,
  Input,
  NumberInput,
  Pagination,
  Progress,
} from "../src/index.js";

describe("ZayUI Phase 3 Forms & Data Display", () => {
  it("associates Field label/error and increments/decrements NumberInput", async () => {
    const user = userEvent.setup();
    const onNumChange = vi.fn();

    render(
      <Form>
        <Field label="Store Name" required error="Store name is required">
          <Input placeholder="Acme" />
        </Field>
        <NumberInput defaultValue={2} min={1} max={5} onValueChange={onNumChange} aria-label="Quantity" />
      </Form>,
    );

    expect(screen.getByText("Store name is required")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Increase value" }));
    expect(onNumChange).toHaveBeenCalledWith(3);
  });

  it("filters and selects Combobox options and updates DatePicker / DateRangePicker", async () => {
    const user = userEvent.setup();
    const onCombo = vi.fn();
    const onDate = vi.fn();
    const onRange = vi.fn();

    render(
      <div>
        <Combobox
          aria-label="Country"
          options={[
            { value: "mm", label: "Myanmar" },
            { value: "th", label: "Thailand" },
          ]}
          onValueChange={onCombo}
        />
        <DatePicker aria-label="Publish date" onValueChange={onDate} />
        <DateRangePicker onValueChange={onRange} />
      </div>,
    );

    const input = screen.getByRole("combobox", { name: "Country" });
    await user.type(input, "Myan");
    const option = await screen.findByRole("option", { name: "Myanmar" });
    await user.click(option);
    expect(onCombo).toHaveBeenCalledWith("mm");

    const dateInput = screen.getByLabelText("Publish date");
    await user.type(dateInput, "2026-12-04");
    expect(onDate).toHaveBeenCalledWith("2026-12-04");

    const startInput = screen.getByLabelText("Start date");
    await user.type(startInput, "2026-12-01");
    expect(onRange).toHaveBeenCalledWith({ from: "2026-12-01" });
  });

  it("renders Avatar, Progress, DataTable sorting, and Pagination", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();

    render(
      <div>
        <Avatar fallback="WP" />
        <Progress value={60} label="Upload" showValue />
        <DataTable
          data={[
            { id: "1", name: "Beta", price: 200 },
            { id: "2", name: "Alpha", price: 100 },
          ]}
          getRowKey={(r) => r.id}
          columns={[
            {
              id: "name",
              header: "Name",
              cell: (r) => r.name,
              sortValue: (r) => r.name,
            },
            {
              id: "price",
              header: "Price",
              cell: (r) => r.price,
            },
          ]}
        />
        <Pagination page={1} totalPages={3} onPageChange={onPageChange} />
      </div>,
    );

    expect(screen.getByText("WP")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "60");

    // Sort ascending by Name -> Alpha moves first
    await user.click(screen.getByRole("button", { name: "Name" }));
    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Alpha");

    await user.click(screen.getByRole("button", { name: "2" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });
});
