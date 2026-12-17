export default function BrandLogo({ showSubtitle = true }) {
  return (
    <span className="group inline-flex items-center gap-2.5">
      <span className="inline-flex shrink-0 items-center justify-center rounded-lg transition-all duration-300 group-hover:ring-2 group-hover:ring-emerald-400/70 group-hover:shadow-[0_0_12px_2px_rgba(16,185,129,0.7),0_0_24px_6px_rgba(16,185,129,0.35)]">
        <svg
          width="28"
          height="28"
          viewBox="0 0 28 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="brand-logo-icon h-7 w-7 shrink-0"
        >
          {/* Folded folio body */}
          <path
            d="M5 4.5C5 3.39543 5.89543 2.5 7 2.5H17.5L23.5 8.5V23.5C23.5 24.6046 22.6046 25.5 21.5 25.5H7C5.89543 25.5 5 24.6046 5 23.5V4.5Z"
            fill="#0F172A"
            stroke="#334155"
            strokeWidth="1"
          />
          {/* Folded top-right corner */}
          <path
            d="M17.5 2.5V7.5C17.5 8.05228 17.9477 8.5 18.5 8.5H23.5L17.5 2.5Z"
            fill="#334155"
          />
          {/* Ascending growth bars (navy / sky / emerald green) */}
          <rect x="8.5" y="16.5" width="2.6" height="5" rx="0.8" fill="#64748B" />
          <rect x="12.7" y="13.5" width="2.6" height="8" rx="0.8" fill="#38BDF8" />
          <rect x="16.9" y="10" width="2.6" height="11.5" rx="0.8" fill="#10B981" />
        </svg>
      </span>

      <span className="min-w-0 leading-none">
        <span className="flex items-baseline">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Folio
          </span>
          <span className="text-lg font-semibold text-emerald-600 transition-all duration-300 group-hover:drop-shadow-[0_0_8px_rgba(16,185,129,0.5)] dark:text-emerald-400">
            Desk
          </span>
        </span>
        {showSubtitle && (
          <span className="mt-0.5 block text-[10px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
            WEALTH ADVISORY
          </span>
        )}
      </span>
    </span>
  );
}
