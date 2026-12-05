// The Esencial check box (38g): a 22 px box, accent fill with the
// accent-foreground glyph when done, a 2 px muted border otherwise.
// Decorative: the surrounding control carries the role and state.
export function CheckMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded border-2 ${
        checked
          ? "border-accent bg-accent text-accent-foreground"
          : "border-muted-foreground"
      }`}
    >
      {checked && (
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      )}
    </span>
  );
}
