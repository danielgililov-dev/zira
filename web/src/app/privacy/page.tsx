import { ContactLine, LegalPage } from "@/components/LegalPage";
import { COMPANY_NAME } from "@/lib/site";

export const metadata = { title: "Privacy Policy — Zira" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>This policy explains what {COMPANY_NAME} collects and why.</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Account:</strong> your email and name from Google sign-in.</li>
        <li><strong>Billing:</strong> handled by Stripe. We store your Stripe customer id and plan, never your card number.</li>
        <li><strong>Creations:</strong> your prompts, uploaded images and the images, videos and audio you generate.</li>
        <li><strong>Usage:</strong> credits spent and basic technical logs to keep the service running.</li>
      </ul>
      <h2>Who processes it</h2>
      <p>Supabase (database and file storage), Stripe (payments), Vercel (hosting), and the AI providers that run generations (OpenRouter, which passes them to the model makers such as Google and ByteDance, and Anthropic). Prompts and reference images are sent to them only to create what you asked for.</p>
      <h2>Your choices</h2>
      <p>You can delete any creation from My creations. To delete your account and data, contact us at <ContactLine />.</p>
      <h2>Retention</h2>
      <p>We keep your creations until you delete them or close your account, and billing records as long as the law requires.</p>
      <h2>Children</h2>
      <p>Zira isn&apos;t meant for children under 13, and we don&apos;t knowingly collect their information. If you think a child under 13 has an account, contact us at <ContactLine /> and we&apos;ll delete it.</p>
    </LegalPage>
  );
}
