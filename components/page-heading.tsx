export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description: string; action?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="mb-1 text-xs font-bold uppercase tracking-[0.12em] text-[#175cd3]">{eyebrow}</p> : null}
        <h1 className="text-[clamp(1.65rem,4vw,2.25rem)] font-bold tracking-[-0.04em] text-[#101828]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#667085] sm:text-base">{description}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
