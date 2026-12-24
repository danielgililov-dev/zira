import { ContactLine, LegalPage } from "@/components/LegalPage";

export const metadata = { title: "Refund Policy — Zira" };

export default function RefundPage() {
  return (
    <LegalPage title="Refund Policy">
      <ul>
        <li><strong>Failed generations:</strong> credits are refunded automatically when a generation fails on our side.</li>
        <li><strong>Credit packs:</strong> refundable within 7 days if none of the pack&apos;s credits have been used; contact us.</li>
        <li><strong>Cancelling:</strong> cancel anytime from Plan &amp; credits. Your plan stays active until the end of the paid month; we don&apos;t charge again.</li>
        <li><strong>Subscription charges:</strong> because credits are spent on paid AI processing, charges aren&apos;t refundable once credits from that month have been used. If you were charged by mistake and haven&apos;t used that month&apos;s credits, contact us within 7 days for a full refund.</li>
      </ul>
      <p>Questions: <ContactLine />.</p>
    </LegalPage>
  );
}
