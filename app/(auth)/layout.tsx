export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-slate-50 to-emerald-50 p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white">
            K
          </div>
          <h1 className="text-2xl font-bold text-slate-900">KeuanganKu</h1>
          <p className="mt-1 text-sm text-slate-500">
            Catat keuanganmu, capai targetmu.
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
