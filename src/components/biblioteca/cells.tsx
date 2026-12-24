import type { ComponentProps } from "react";

// 16 px: iOS Safari zooms into any field smaller than that on focus.
const CELL =
  "min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent";
export const CELL_FIELD = `${CELL} h-11 overflow-hidden text-ellipsis`;
// Grows with its text; a browser without field-sizing keeps one line that scrolls.
export const CELL_AREA = `${CELL} block min-h-11 field-sizing-content resize-none py-2.5`;

const OPTION_CLASS = "bg-surface text-left text-sm text-foreground";
const RATINGS = [
  { value: "", label: "—" },
  ...Array.from({ length: 11 }, (_, n) => ({ value: String(n), label: String(n) })),
];

export function CheckCell({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
      {/* Same 22 px box as the blocks of Hoy. */}
      <input
        type="checkbox"
        checked={checked}
        aria-label={label}
        onChange={(e) => onChange(e.target.checked)}
        className="peer h-[22px] w-[22px] cursor-pointer appearance-none rounded border-2 border-muted-foreground checked:border-accent checked:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      />
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="pointer-events-none absolute hidden h-4 w-4 text-accent-foreground peer-checked:block"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </label>
  );
}

// The text is drawn by the span; the real select sits on top, transparent and
// at 16 px, like the tags of Hoy.
export function SelectCell({
  text,
  textClass,
  options,
  className,
  ...select
}: {
  text: string;
  textClass: string;
  options: ReadonlyArray<{ value: string; label: string }>;
} & ComponentProps<"select">) {
  return (
    <div
      className={`relative h-11 has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-accent has-[:focus-visible]:ring-inset ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none flex h-full items-center text-sm ${textClass}`}
      >
        {text}
      </span>
      <select
        {...select}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent text-base opacity-0 outline-none"
      >
        {options.map(({ value, label }) => (
          <option key={value} value={value} className={OPTION_CLASS}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function RatingCell({
  label,
  rating,
  onChange,
}: {
  label: string;
  rating: number | null;
  onChange: (rating: number | null) => void;
}) {
  return (
    <SelectCell
      aria-label={label}
      value={rating ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      text={`${rating ?? "—"}/10`}
      textClass={`justify-center tabular-nums ${
        rating === null ? "text-muted-foreground" : "font-semibold"
      }`}
      options={RATINGS}
      className="w-14 shrink-0"
    />
  );
}
