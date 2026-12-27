import type { CSSProperties } from "react";

interface IconProps {
  className?: string;
}

const svg = {
  viewBox: "0 0 20 20",
  "aria-hidden": true,
  focusable: false,
} as const;

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function Coin({ className = "size-[18px]" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <circle cx="10" cy="10" r="9" fill="#ffcf5c" />
      <circle cx="10" cy="10" r="5.6" fill="none" stroke="#b47a14" strokeWidth="1.6" />
    </svg>
  );
}

export function Heart({ className = "size-4" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path
        fill="currentColor"
        d="M10 17.2s-7-4.1-7-9.1A3.9 3.9 0 0 1 10 5.7a3.9 3.9 0 0 1 7 2.4c0 5-7 9.1-7 9.1z"
      />
    </svg>
  );
}

export function Bolt({ className = "size-4" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path fill="currentColor" d="M11.6 1.5 4 11.2h4.6l-1.2 7.3 8.6-10.2h-4.8z" />
    </svg>
  );
}

/** Forward chevron for RTL (points left). */
export function Forward({ className = "size-5" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path {...stroke} strokeWidth={2.4} d="M12.5 4 6.5 10l6 6" />
    </svg>
  );
}

/** Back chevron for RTL (points right). */
export function Back({ className = "size-5" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path {...stroke} strokeWidth={2.4} d="M7.5 4l6 6-6 6" />
    </svg>
  );
}

export function Check({ className = "size-4" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path {...stroke} strokeWidth={2.6} d="M4 10.5l4 4 8-9" />
    </svg>
  );
}

export function Lock({ className = "size-5" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <rect x="4" y="9" width="12" height="9" rx="2.5" fill="currentColor" />
      <path {...stroke} d="M6.8 9V6.6a3.2 3.2 0 0 1 6.4 0V9" />
    </svg>
  );
}

export function Pause({ className = "size-5" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <rect x="4.5" y="3.5" width="4" height="13" rx="1.4" fill="currentColor" />
      <rect x="11.5" y="3.5" width="4" height="13" rx="1.4" fill="currentColor" />
    </svg>
  );
}

export function Sparkle({ className = "size-6" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path
        fill="currentColor"
        d="M10 1.5l2 6 6 2.5-6 2.5-2 6-2-6-6-2.5 6-2.5z"
      />
    </svg>
  );
}

export function Merge({ className = "size-6" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <circle {...stroke} cx="7.4" cy="10" r="5" />
      <circle {...stroke} cx="12.6" cy="10" r="5" />
    </svg>
  );
}

export function ArrowUp({ className = "size-6" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path {...stroke} strokeWidth={2.4} d="M10 16.5V4.5M4.8 9.6 10 4.4l5.2 5.2" />
    </svg>
  );
}

export function Star({ className = "size-4" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path
        fill="currentColor"
        d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"
      />
    </svg>
  );
}

export function Orb({
  color,
  size = 40,
  className = "",
}: {
  color: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`orb ${className}`}
      style={{ width: size, height: size, "--c": color } as CSSProperties}
    />
  );
}

export function Gem({ className = "size-[18px]" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M10 2 17 8l-7 10L3 8z" fill="#5cc8ff" />
      <path d="M10 2 17 8H3z" fill="#bfeaff" />
    </svg>
  );
}

export function Trophy({ className = "size-[18px]" }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path fill="#ffcf5c" d="M5 3h10v4a5 5 0 0 1-10 0zM8.5 12h3v3h2.5v2h-8v-2h2.5z" />
      <path {...stroke} stroke="#ffcf5c" d="M5 4.5H2.5v1.5A3 3 0 0 0 5.5 9M15 4.5h2.5v1.5a3 3 0 0 1-3 3" />
    </svg>
  );
}
