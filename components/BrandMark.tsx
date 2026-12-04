import { cn } from "@/lib/utils";

/** The JD monogram used for the app icon and favicon (public/favicon.svg), drawn inline for the navbar. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" focusable="false" className={cn("block", className)}>
      <defs>
        <linearGradient id="brand-mark-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#221e1b" />
          <stop offset="100%" stopColor="#0e0c0a" />
        </linearGradient>
        <linearGradient id="brand-mark-accent" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fbbf77" />
          <stop offset="50%" stopColor="#ea7d3a" />
          <stop offset="100%" stopColor="#b44622" />
        </linearGradient>
        <clipPath id="brand-mark-clip">
          <rect width="512" height="512" rx="112" />
        </clipPath>
      </defs>
      <g clipPath="url(#brand-mark-clip)">
        <rect width="512" height="512" fill="url(#brand-mark-bg)" />
        <circle cx="388" cy="116" r="195" fill="#ea7d3a" opacity="0.13" />
      </g>
      <path
        d="M188 134 H238 V294 C238 350 200 384 146 384 C120 384 98 376 84 364 L106 322 C116 330 128 336 144 336 C172 336 188 318 188 288 V134 Z"
        fill="#faf7f2"
      />
      <path
        d="M270 134 H328 C392 134 430 178 430 256 C430 334 392 378 328 378 H270 V134 Z M318 178 V334 H328 C364 334 382 306 382 256 C382 206 364 178 328 178 H318 Z"
        fill="url(#brand-mark-accent)"
      />
      <circle cx="136" cy="244" r="16" fill="url(#brand-mark-accent)" />
    </svg>
  );
}
