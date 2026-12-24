import { ContactLine, LegalPage } from "@/components/LegalPage";
import { COMPANY_NAME } from "@/lib/site";

export const metadata = { title: "Terms of Service — Zira" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>These terms are between you and {COMPANY_NAME} (&quot;Zira&quot;, &quot;we&quot;). By using Zira you agree to them.</p>
      <h2>What Zira does</h2>
      <p>Zira lets you create cartoon characters, images and videos with AI models run by third-party providers. Results can be imperfect or unexpected.</p>
      <h2>Your account and plan</h2>
      <ul>
        <li>Creating content requires a paid plan. Plans renew monthly until cancelled.</li>
        <li>Each plan includes credits every billing month. Monthly credits don&apos;t roll over. Members can also buy one-time credit packs; pack credits are used after the monthly credits and expire 12 months after your latest pack purchase. Refunded credits don&apos;t expire while your account is open. Using any credits needs an active plan.</li>
        <li>Credits have no cash value and can&apos;t be transferred or sold.</li>
        <li>Credits for a generation that fails on our side are refunded automatically.</li>
      </ul>
      <h2>What you can&apos;t make</h2>
      <ul>
        <li>Content showing real, identifiable people (including celebrities and public figures) without their consent, or impersonating anyone.</li>
        <li>Sexual content, any content sexualising minors, or graphic violence.</li>
        <li>Characters, logos or other material owned by someone else, unless you have the rights.</li>
        <li>Content that is illegal, harassing, hateful, or meant to deceive (for example fake news or fraud).</li>
      </ul>
      <p>We may block prompts, remove content and suspend accounts that break these rules, without a refund for the misuse.</p>
      <h2>Your content</h2>
      <p>You own what you create with Zira, to the extent the law allows. You give us the permission we need to store, process and show it to you. Inputs you upload must be yours or used with permission.</p>
      <h2>Disclaimers and liability</h2>
      <p>Zira is provided &quot;as is&quot;. To the extent the law allows, our total liability is limited to what you paid us in the 3 months before the claim.</p>
      <h2>Changes</h2>
      <p>We may update these terms; we&apos;ll post the new date above. Questions: <ContactLine />.</p>
    </LegalPage>
  );
}
