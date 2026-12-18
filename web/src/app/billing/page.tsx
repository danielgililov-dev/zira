import { BillingView } from "@/components/BillingView";
import { ToolPage } from "@/components/ToolPage";

export const metadata = { title: "Plan & credits — Zira" };

export default function BillingPage() {
  return (
    <ToolPage>
      <h1 className="mb-6 font-display text-4xl font-extrabold tracking-tight">Plan & credits</h1>
      <BillingView />
    </ToolPage>
  );
}
