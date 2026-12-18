import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { LEGAL_UPDATED, SUPPORT_EMAIL } from "@/lib/site";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <h1 className="font-display text-4xl font-extrabold tracking-tight md:text-5xl">{title}</h1>
        <p className="mt-3 text-sm text-muted">Last updated {LEGAL_UPDATED}</p>
        <div className="legal mt-10 space-y-5 leading-relaxed text-foreground/80">{children}</div>
      </main>
      <Footer />
    </>
  );
}

/** "email us at x" when a support address is configured, otherwise points to the contact page. */
export function ContactLine() {
  return SUPPORT_EMAIL ? (
    <a href={`mailto:${SUPPORT_EMAIL}`} className="text-brand underline">{SUPPORT_EMAIL}</a>
  ) : (
    <a href="/contact" className="text-brand underline">our contact page</a>
  );
}
