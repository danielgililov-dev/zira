import { ContactLine, LegalPage } from "@/components/LegalPage";
import { COMPANY_NAME } from "@/lib/site";

export const metadata = { title: "Terms of Service — Zira" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>These terms are between you and {COMPANY_NAME} (&quot;Zira&quot;, &quot;we&quot;). By using Zira you agree to them.</p>
      <h2>What Zira does</h2>
      <p>Zira lets you create cartoon characters, images and videos with AI models run by third-party providers. Results can be imperfect or unexpected.</p>
      <h2>Who can use Zira</h2>
      <p>You must be at least 13 years old to use Zira. If you&apos;re under 18, you need a parent or guardian&apos;s permission, and they must make any payments and agree to these terms for you.</p>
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
        <li>Content that is illegal, harassing, bullying, hateful, or meant to deceive (for example fake news, scams, or passing off a video as real footage).</li>
        <li>Content that encourages self-harm, terrorism or violence against real people or places.</li>
        <li>Trying to get around Zira&apos;s safety filters.</li>
      </ul>
      <p>Zira checks prompts automatically and the AI providers run their own safety checks, so some requests are refused. We may remove content and suspend or close accounts that break these rules, without a refund for the misuse. We report content that sexualises minors to the authorities (in the US, to NCMEC) as the law requires.</p>
      <h2>Your content</h2>
      <p>You own what you create with Zira, to the extent the law allows. You give us the permission we need to store, process and show it to you. Inputs you upload must be yours or used with permission. Everything Zira makes is AI-generated; you&apos;re responsible for how you use and share it, and you shouldn&apos;t present it as real footage of real events.</p>
      <h2>Copyright complaints</h2>
      <p>If you believe something made with Zira uses your work or your likeness without permission, contact us at <ContactLine /> with a link or description of the content, what it infringes, your contact details, and a statement that you&apos;re the owner (or authorised to act for them). We&apos;ll review it promptly and remove infringing content. Accounts that repeatedly infringe will be closed.</p>
      <h2>Disclaimers and liability</h2>
      <p>Zira is provided &quot;as is&quot;, without warranties of any kind. AI results can be inaccurate, unexpected or resemble existing material by chance; check what you make before using it. To the extent the law allows, we&apos;re not liable for indirect or consequential losses, and our total liability is limited to what you paid us in the 3 months before the claim.</p>
      <p>You agree to cover {COMPANY_NAME}&apos;s costs from claims caused by content you make or upload, or by your breaking these terms.</p>
      <h2>Changes</h2>
      <p>We may update these terms; we&apos;ll post the new date above. Questions: <ContactLine />.</p>
    </LegalPage>
  );
}
