import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="max-w-lg border-y border-slate-200 bg-white px-5 py-10 text-center">
        <p className="text-sm font-medium text-green-800">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-950">Page not found</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">The requested staff page does not exist or may have moved.</p>
        <Link href="/dashboard" className="mt-5 inline-flex min-h-10 items-center rounded-md bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800">Return to dashboard</Link>
      </div>
    </main>
  );
}
