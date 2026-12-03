export function BrandLogo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-label="SS-02 Portal Logo"
    >
      <defs>
        <linearGradient id="ss02-logo-bg" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5B4DF7" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#ss02-logo-bg)" />
      <path
        d="M32 11.5L48.5 17.8V31.5C48.5 42.2 41.3 49.4 32 53C22.7 49.4 15.5 42.2 15.5 31.5V17.8L32 11.5Z"
        stroke="#FFFFFF"
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      <path
        d="M26.2 27.4C26.2 24.3 28.7 22.2 32 22.2C35.3 22.2 37.8 24.2 37.8 27.1C37.8 29.6 36.1 31.2 33.4 33.1L26.2 38.6H38.2"
        stroke="#FFFFFF"
        strokeWidth="3.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
