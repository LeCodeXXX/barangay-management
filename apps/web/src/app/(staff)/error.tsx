"use client";

import { Button } from "@/components/ui";

export default function StaffError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-xl border-y border-red-200 bg-red-50 px-5 py-8">
      <h1 className="text-xl font-semibold text-red-950">This workspace could not be loaded</h1>
      <p className="mt-2 text-sm leading-6 text-red-900">
        The request failed unexpectedly. Your changes were not confirmed. Try again, or return to the dashboard.
      </p>
      <Button className="mt-5" variant="secondary" onClick={reset}>Try again</Button>
    </div>
  );
}
