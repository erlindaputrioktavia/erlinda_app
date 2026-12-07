export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#E3EFEA] via-[#F7F9F8] to-[#FCEBEF] p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#3D7A68] to-[#529480] text-lg font-bold text-white shadow-sm">
            S
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Spendly</h1>
          <p className="mt-1 text-sm text-slate-500">
            Catat keuanganmu, capai targetmu.
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
