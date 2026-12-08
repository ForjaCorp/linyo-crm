type LinyoMarkProps = {
  className?: string;
  boxed?: boolean;
  title?: string;
};

export function LinyoMark({ className, boxed = false, title }: LinyoMarkProps) {
  return (
    <svg
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={className}
      role={title ? "img" : undefined}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {boxed && <rect width="96" height="96" rx="26" fill="var(--color-chrome)" />}
      <path
        d="M30 20V54C30 62.8 35.2 68 44 68H58"
        stroke={boxed ? "var(--color-on-chrome)" : "var(--color-ink)"}
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="74" cy="68" r="8" fill="var(--color-action)" />
    </svg>
  );
}
