export function FlashMessage({ error, success }: { error?: string; success?: string }) {
  const message = error || success;
  if (!message) return null;
  return (
    <p role={error ? "alert" : "status"} className={`mb-6 rounded-lg border p-3 text-sm font-medium ${error ? "border-[#fecdca] bg-[#fef3f2] text-[#b42318]" : "border-[#abefc6] bg-[#ecfdf3] text-[#067647]"}`}>
      {message}
    </p>
  );
}
