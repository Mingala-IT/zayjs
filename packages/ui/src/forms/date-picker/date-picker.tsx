import { Popover as BasePopover } from "@base-ui/react/popover";
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { forwardRef, type InputHTMLAttributes, useEffect, useMemo, useState } from "react";
import { CONTROL_BASE_CLASSES } from "#primitives/input/input";
import { cn } from "#utils";

export type DatePickerMode = "date" | "datetime";

export interface DatePickerProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "defaultValue" | "onChange"
  > {
  mode?: DatePickerMode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  min?: string;
  max?: string;
  invalid?: boolean;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

interface ParsedDateTime {
  year: number;
  month: number; // 0-11
  day: number; // 1-31
  hours: number; // 0-23
  minutes: number; // 0-59
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseValue(raw: string | undefined): ParsedDateTime | null {
  if (!raw?.trim()) return null;
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2}))?/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hours = match[4] !== undefined ? Number(match[4]) : 0;
  const minutes = match[5] !== undefined ? Number(match[5]) : 0;
  if (month < 0 || month > 11 || day < 1 || day > 31 || hours > 23 || minutes > 59) {
    return null;
  }
  const check = new Date(year, month, day);
  if (check.getFullYear() !== year || check.getMonth() !== month || check.getDate() !== day) {
    return null;
  }
  return { year, month, day, hours, minutes };
}

function formatIsoValue(parsed: ParsedDateTime, mode: DatePickerMode): string {
  const datePart = `${parsed.year}-${pad2(parsed.month + 1)}-${pad2(parsed.day)}`;
  if (mode === "date") return datePart;
  return `${datePart}T${pad2(parsed.hours)}:${pad2(parsed.minutes)}`;
}

function toDayKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

function buildCalendarDays(viewYear: number, viewMonth: number) {
  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const startDow = firstOfMonth.getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

  const cells: Array<{ year: number; month: number; day: number; inMonth: boolean }> = [];

  for (let i = startDow - 1; i >= 0; i--) {
    const prevDate = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
    cells.push({
      year: prevDate.getFullYear(),
      month: prevDate.getMonth(),
      day: prevDate.getDate(),
      inMonth: false,
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ year: viewYear, month: viewMonth, day, inMonth: true });
  }

  const trailing = 42 - cells.length;
  for (let day = 1; day <= trailing; day++) {
    const nextDate = new Date(viewYear, viewMonth + 1, day);
    cells.push({
      year: nextDate.getFullYear(),
      month: nextDate.getMonth(),
      day: nextDate.getDate(),
      inMonth: false,
    });
  }

  return cells;
}

export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(
  {
    mode = "date",
    className,
    value,
    defaultValue,
    onValueChange,
    min,
    max,
    disabled,
    placeholder,
    invalid,
    "aria-invalid": ariaInvalid,
    ...props
  },
  ref,
) {
  const isInvalid = Boolean(invalid || ariaInvalid === true || ariaInvalid === "true");
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? "");
  const currentValue = isControlled ? value : internalValue;

  const parsed = useMemo(() => parseValue(currentValue), [currentValue]);
  const today = useMemo(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
      hours: now.getHours(),
      minutes: now.getMinutes(),
    };
  }, []);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsed?.year ?? today.year);
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? today.month);

  useEffect(() => {
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [parsed]);

  const minDayKey = useMemo(() => {
    const p = parseValue(min);
    return p ? toDayKey(p.year, p.month, p.day) : null;
  }, [min]);

  const maxDayKey = useMemo(() => {
    const p = parseValue(max);
    return p ? toDayKey(p.year, p.month, p.day) : null;
  }, [max]);

  const emitValue = (next: string) => {
    if (!isControlled) setInternalValue(next);
    onValueChange?.(next);
  };

  const days = useMemo(() => buildCalendarDays(viewYear, viewMonth), [viewYear, viewMonth]);
  const selectedKey = parsed ? toDayKey(parsed.year, parsed.month, parsed.day) : null;
  const todayKey = toDayKey(today.year, today.month, today.day);

  const selectedHours = parsed?.hours ?? 9;
  const selectedMinutes = parsed?.minutes ?? 0;
  const isPm = selectedHours >= 12;
  const displayHour12 = selectedHours % 12 === 0 ? 12 : selectedHours % 12;

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const selectDay = (year: number, month: number, day: number) => {
    const next: ParsedDateTime = {
      year,
      month,
      day,
      hours: selectedHours,
      minutes: selectedMinutes,
    };
    emitValue(formatIsoValue(next, mode));
    setViewYear(year);
    setViewMonth(month);
    if (mode === "date") {
      setOpen(false);
    }
  };

  const updateTime = (hours: number, minutes: number) => {
    const base = parsed ?? today;
    emitValue(
      formatIsoValue(
        {
          year: base.year,
          month: base.month,
          day: base.day,
          hours: ((hours % 24) + 24) % 24,
          minutes: ((minutes % 60) + 60) % 60,
        },
        "datetime",
      ),
    );
  };

  const setTodayOrNow = () => {
    const now = new Date();
    const next: ParsedDateTime = {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
      hours: now.getHours(),
      minutes: now.getMinutes(),
    };
    emitValue(formatIsoValue(next, mode));
    setViewYear(next.year);
    setViewMonth(next.month);
    if (mode === "date") {
      setOpen(false);
    }
  };

  const clearValue = () => {
    emitValue("");
  };

  const defaultPlaceholder = mode === "datetime" ? "YYYY-MM-DD HH:mm" : "YYYY-MM-DD";

  return (
    <BasePopover.Root open={open} onOpenChange={(nextOpen) => !disabled && setOpen(nextOpen)}>
      <div className="relative flex w-full items-center">
        <input
          ref={ref}
          type="text"
          value={currentValue}
          disabled={disabled}
          placeholder={placeholder ?? defaultPlaceholder}
          onChange={(e) => emitValue(e.target.value)}
          aria-invalid={isInvalid || undefined}
          data-invalid={isInvalid ? "" : undefined}
          className={cn(
            CONTROL_BASE_CLASSES,
            "w-full py-2 pl-3.5 text-sm font-normal tabular-nums",
            currentValue && !disabled ? "pr-16" : "pr-10",
            className,
          )}
          {...props}
        />

        <div className="absolute right-1.5 flex items-center gap-0.5">
          {currentValue && !disabled && (
            <button
              type="button"
              aria-label="Clear date"
              onClick={clearValue}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <BasePopover.Trigger
            type="button"
            disabled={disabled}
            aria-label={mode === "datetime" ? "Open date and time picker" : "Open date picker"}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Calendar className="h-4 w-4" />
          </BasePopover.Trigger>
        </div>
      </div>

      <BasePopover.Portal>
        <BasePopover.Positioner
          side="bottom"
          align="start"
          sideOffset={8}
          className="z-50 outline-none"
        >
          <BasePopover.Popup className="w-[296px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white p-3.5 shadow-xl ring-1 ring-slate-900/10 outline-none">
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-slate-900">
                {MONTHS[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center">
              {WEEKDAYS.map((day) => (
                <span key={day} className="py-1 text-[11px] font-medium text-slate-400">
                  {day}
                </span>
              ))}
              {days.map((cell) => {
                const key = toDayKey(cell.year, cell.month, cell.day);
                const isSelected = key === selectedKey;
                const isToday = key === todayKey;
                const isOutOfBounds =
                  (minDayKey !== null && key < minDayKey) ||
                  (maxDayKey !== null && key > maxDayKey);

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isOutOfBounds}
                    aria-label={`${MONTHS[cell.month]} ${cell.day}, ${cell.year}`}
                    aria-pressed={isSelected}
                    onClick={() => selectDay(cell.year, cell.month, cell.day)}
                    className={cn(
                      "flex h-8 w-full cursor-pointer items-center justify-center rounded-lg text-xs tabular-nums transition",
                      isSelected
                        ? "bg-slate-900 font-semibold text-white"
                        : isToday
                          ? "bg-slate-100 font-semibold text-slate-900 hover:bg-slate-200"
                          : cell.inMonth
                            ? "text-slate-700 hover:bg-slate-100"
                            : "text-slate-300 hover:bg-slate-50",
                      isOutOfBounds && "cursor-not-allowed opacity-30 hover:bg-transparent",
                    )}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {mode === "datetime" && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Time</span>
                </div>
                <div className="flex items-center gap-1">
                  <select
                    aria-label="Hour"
                    value={displayHour12}
                    onChange={(e) => {
                      const h12 = Number(e.target.value);
                      const h24 = isPm ? (h12 === 12 ? 12 : h12 + 12) : h12 === 12 ? 0 : h12;
                      updateTime(h24, selectedMinutes);
                    }}
                    className="h-7 cursor-pointer rounded-lg bg-slate-100 px-1.5 text-xs font-medium tabular-nums text-slate-900 outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
                      <option key={h} value={h}>
                        {pad2(h)}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs font-semibold text-slate-400">:</span>
                  <select
                    aria-label="Minute"
                    value={selectedMinutes}
                    onChange={(e) => updateTime(selectedHours, Number(e.target.value))}
                    className="h-7 cursor-pointer rounded-lg bg-slate-100 px-1.5 text-xs font-medium tabular-nums text-slate-900 outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {Array.from({ length: 60 }, (_, m) => m).map((m) => (
                      <option key={m} value={m}>
                        {pad2(m)}
                      </option>
                    ))}
                  </select>
                  <div className="flex overflow-hidden rounded-lg bg-slate-100 p-0.5 text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={() => isPm && updateTime(selectedHours - 12, selectedMinutes)}
                      className={cn(
                        "cursor-pointer rounded-md px-1.5 py-0.5 transition",
                        !isPm ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900",
                      )}
                    >
                      AM
                    </button>
                    <button
                      type="button"
                      onClick={() => !isPm && updateTime(selectedHours + 12, selectedMinutes)}
                      className={cn(
                        "cursor-pointer rounded-md px-1.5 py-0.5 transition",
                        isPm ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900",
                      )}
                    >
                      PM
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
              <button
                type="button"
                onClick={clearValue}
                className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Clear
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={setTodayOrNow}
                  className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  {mode === "datetime" ? "Now" : "Today"}
                </button>
                {mode === "datetime" && (
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="cursor-pointer rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-slate-800"
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
});

export type DateTimePickerProps = Omit<DatePickerProps, "mode">;

export const DateTimePicker = forwardRef<HTMLInputElement, DateTimePickerProps>(
  function DateTimePicker(props, ref) {
    return <DatePicker ref={ref} mode="datetime" {...props} />;
  },
);
