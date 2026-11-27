import type { LucideIcon } from "lucide-react";

const styles = {
  success: "bg-[#ecfdf3] text-[#067647]",
  warning: "bg-[#fffaeb] text-[#b54708]",
  danger: "bg-[#fef3f2] text-[#b42318]",
  info: "bg-[#eff6ff] text-[#175cd3]",
  neutral: "bg-[#f2f4f7] text-[#475467]",
};

export function StatusPill({ label, tone = "neutral", icon: Icon }: { label: string; tone?: keyof typeof styles; icon?: LucideIcon }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${styles[tone]}`}>
      {Icon ? <Icon className="size-3.5" aria-hidden="true" /> : null}
      {label}
    </span>
  );
}
