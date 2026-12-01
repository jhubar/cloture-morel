export default function AdminLoading() {
  return (
    <main className="flex flex-1 flex-col bg-sand">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <div className="h-9 w-64 animate-pulse rounded-lg bg-sand-200" />
        <div className="mt-6 h-11 w-full animate-pulse rounded-lg bg-sand-200" />
        <div className="mt-8 h-64 animate-pulse rounded-xl bg-sand-200" />
      </div>
    </main>
  );
}
