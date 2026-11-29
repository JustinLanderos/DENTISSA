// Ilustración de un diente (decorativa)
export default function ToothArt({ size = 220, ...props }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ffe0e9" />
        </linearGradient>
      </defs>
      <path
        d="M60 14c-9-6-22-7-30-1-10 8-9 24-4 38 4 10 5 20 7 31 1 7 4 14 9 14 6 0 7-8 9-17 1-5 3-9 9-9s8 4 9 9c2 9 3 17 9 17 5 0 8-7 9-14 2-11 3-21 7-31 5-14 6-30-4-38-8-6-21-5-30 1z"
        fill="url(#tg)" stroke="#d75078" strokeWidth="3" strokeLinejoin="round" />
      <path d="M38 30c3-4 8-5 12-3" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".9" />
    </svg>
  );
}
