import { Suspense } from "react";
import { AccountsPage } from "@/features/administration/accounts/AccountsPage";
import { LoadingState, Panel } from "@/features/administration/ui";

export default function Page() {
  return <Suspense fallback={<Panel><LoadingState label="Loading staff accounts…" /></Panel>}><AccountsPage /></Suspense>;
}

