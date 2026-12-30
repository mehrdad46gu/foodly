export default function Loading() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="text-center" role="status" aria-live="polite">
        <div className="mx-auto mb-4 size-9 animate-spin rounded-full border-4 border-[#f6d9c8] border-t-[#ef783d]" />
        <p className="text-sm font-medium text-[#65707a]">در حال بارگذاری…</p>
      </div>
    </main>
  );
}
