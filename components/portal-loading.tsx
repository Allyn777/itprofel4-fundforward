export function PortalLoading() {
  return (
    <div role="status" className="space-y-4 motion-safe:animate-pulse">
      <p className="text-sm text-[#475467]">Loading page…</p>
      <div className="h-8 w-48 rounded-lg bg-slate-200" aria-hidden="true" />
      <div className="card h-32" aria-hidden="true" />
    </div>
  );
}
