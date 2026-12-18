const QA: [string, string][] = [
  ["Do I need experience?", "No. Describe a character in plain words, pick a style, and Zira draws them from every angle. Then pick that character to make images, videos and talking clips."],
  ["Do I need a paid plan?", "Yes, generating needs a plan; plans start at $9/month. You can look around every tool first and see exactly what each thing costs."],
  ["How do credits work?", "Each plan gives you credits every month. Every tool shows its price on the Create button before you start. If a generation fails, the credits come straight back."],
  ["Will my character look the same in every video?", "That's the point of the character sheet: Zira saves your character from the front, sides and back and uses that sheet as the reference for every new image and video."],
  ["Can I make videos of real people or celebrities?", "No. Zira is for original characters only. Real people, celebrities and other people's characters are blocked."],
  ["Who owns what I make?", "You do. You can download everything and post it anywhere, subject to our Terms."],
  ["Can I cancel?", "Anytime, from Plan & credits. Your plan stays active until the end of the month you paid for."],
];

export function FAQ() {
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
