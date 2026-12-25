const QA: [string, string][] = [
  ["Do I need experience?", "No. Pick a preset and describe a character in plain words, or upload a photo of yourself, and Zira draws them as a cartoon from every angle. Then @mention them in a video prompt."],
  ["Do I need a paid plan?", "Yes, generating needs a plan; plans start at $9/month. You can look around every tool first and see exactly what each thing costs."],
  ["How do credits work?", "Each plan gives you credits every month. Every tool shows its price on the Create button before you start. If a generation fails, the credits come straight back."],
  ["Which video model should I pick?", "Seedance 2.5 looks best. Seedance Flash is cheaper and great for drafts: 480p (Seedance 2.5 Flash) is the cheapest, 720p HD (the newer Seedance 2.6 Flash) is sharper. The credit price is shown next to each one before you create."],
  ["Will my character look the same in every video?", "That's the point of the character sheet: Zira saves your character from the front, sides and back and uses that sheet as the reference for every new image and video."],
  ["Can I turn myself into a cartoon?", "Yes. In Characters, choose From a photo and upload a clear photo of yourself. You can use a photo of someone else only with their permission (and only your own child's photo)."],
  ["Can I make videos of celebrities?", "No. Celebrities, public figures and other people's characters are blocked."],
  ["Who owns what I make?", "You do. You can download everything and post it anywhere, subject to our Terms."],
  ["Can I cancel?", "Anytime, from Plan & credits. Your plan stays active until the end of the month you paid for."],
];

export function FAQ({ plain = false }: { plain?: boolean }) {
  if (plain) {
    return (
      <div className="divide-y divide-white/10 border-y border-white/10">
        {QA.map(([q, a]) => (
          <details key={q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-bold">
              {q}
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-lg transition group-open:rotate-45 group-open:bg-[#f2609e] group-open:text-black">+</span>
            </summary>
            <p className="mt-3 pr-10 leading-relaxed text-foreground/70">{a}</p>
          </details>
        ))}
      </div>
    );
  }
  return (
    <div className="divide-y divide-white/10 rounded-3xl border border-line bg-panel">
      {QA.map(([q, a]) => (
        <details key={q} className="group px-6 py-5">
          <summary className="flex cursor-pointer items-center justify-between font-display text-lg font-bold">
            {q}
            <span className="text-2xl text-brand transition group-open:rotate-45">+</span>
          </summary>
          <p className="mt-3 leading-relaxed text-foreground/75">{a}</p>
        </details>
      ))}
    </div>
  );
}
