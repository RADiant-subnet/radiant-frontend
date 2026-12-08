export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="relative inline-flex size-8 items-center justify-center rounded-xl border border-gold/30 bg-linear-to-br from-surface-elevated to-surface shadow-[0_0_20px_-6px_rgba(253,176,34,0.45)]">
        <svg
          viewBox="0 0 24 24"
          className="size-4.5"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="8.5"
            className="stroke-accent/70"
            strokeWidth="1.5"
            strokeDasharray="34 10"
          />
          <path
            d="M12 4.5v3M12 16.5v3M4.5 12h3M16.5 12h3"
            className="stroke-accent"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="3" className="fill-gold" />
          <circle
            cx="12"
            cy="12"
            r="5.2"
            className="stroke-gold/35"
            strokeWidth="1.2"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-subhead font-bold tracking-heading text-foreground">
          RAD<span className="font-semibold text-accent">iant</span>
        </span>
        <span className="mt-0.5 text-micro font-medium tracking-brand text-muted uppercase">
          Radiology AI
        </span>
      </span>
    </span>
  );
}
