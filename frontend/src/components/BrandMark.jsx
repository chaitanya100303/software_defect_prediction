export default function BrandMark() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className="h-8 w-8 shrink-0 shadow-sm rounded-lg"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="14" fill="#2563EB" />
        <path
          d="M32 12L17 18.5V30.5C17 40.3 23.4 49.3 32 52C40.6 49.3 47 40.3 47 30.5V18.5L32 12Z"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <circle cx="31" cy="30" r="6.5" stroke="#FFFFFF" strokeWidth="3.2" />
        <path d="M35.8 34.8L41 40" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
      <div className="leading-tight">
        <span className="font-semibold tracking-tight text-base text-slate-900">
          DefectLens
        </span>
      </div>
    </div>
  );
}
