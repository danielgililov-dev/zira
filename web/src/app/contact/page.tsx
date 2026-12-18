import { LegalPage } from "@/components/LegalPage";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata = { title: "Contact — Zira" };

export default function ContactPage() {
  return (
    <LegalPage title="Contact us">
      <p>Questions about your account, credits, billing, a refund, privacy, or a content complaint? We&apos;re here to help.</p>
      {SUPPORT_EMAIL ? (
        <a href={`mailto:${SUPPORT_EMAIL}`} className="btn-grad inline-block rounded-2xl px-6 py-4 text-lg">Email {SUPPORT_EMAIL}</a>
      ) : (
        <p className="rounded-xl border border-line bg-panel p-4 text-muted">Our support address is coming soon.</p>
      )}
      <p className="text-sm text-muted">We usually reply within 1–2 business days.</p>
    </LegalPage>
  );
}
