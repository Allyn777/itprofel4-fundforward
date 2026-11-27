import type { LucideIcon } from "lucide-react";

export function StatCard({ label, value, detail, icon: Icon, tone = "blue" }: { label: string; value: string; detail: string; icon: LucideIcon; tone?: "blue" | "green" | "amber" | "slate" }) {
  const tones = {
    blue: "bg-[#eff6ff] text-[#175cd3]",
    green: "bg-[#ecfdf3] text-[#067647]",
    amber: "bg-[#fffaeb] text-[#b54708]",
    slate: "bg-[#f2f4f7] text-[#475467]",
  };

  return (
    <article className="card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#667085]">{label}</p>
          <p className="mt-2 text-[clamp(1.5rem,3vw,2rem)] font-bold tracking-[-0.04em] text-[#101828]">{value}</p>
        </div>
        <span className={`grid size-10 shrink-0 place-items-center rounded-[10px] ${tones[tone]}`}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-xs text-[#667085]">{detail}</p>
    </article>
  );
}
