import Link from "next/link";

export function Logo({ inverse = false, compact = false }: { inverse?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5" aria-label="FundFlow home">
      <span className={`grid size-9 place-items-center rounded-[10px] font-bold ${inverse ? "bg-white text-[#0d2342]" : "bg-[#175cd3] text-white"}`}>
        FF
      </span>
      {!compact ? (
        <span className={`text-xl font-bold tracking-[-0.03em] ${inverse ? "text-white" : "text-[#101828]"}`}>
          FundFlow
        </span>
      ) : null}
    </Link>
  );
}
