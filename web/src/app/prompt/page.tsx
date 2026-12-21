import { AgentBox } from "@/components/create/AgentBox";
import { ToolHeader } from "@/components/create/parts";
import { IconSparkle } from "@/components/Icons";
import { ToolPage } from "@/components/ToolPage";

export const metadata = { title: "Prompt Assistant — Zira" };

export default function PromptPage() {
  return (
    <ToolPage>
      <ToolHeader icon={<IconSparkle className="h-7 w-7" />} title="Prompt Assistant" subtitle="Your idea in any language → a ready prompt, or three story ideas." />
      <div className="mt-8 flex justify-center">
        <AgentBox />
      </div>
      <p className="mt-4 text-center text-sm text-muted">Tip: ask &quot;give me 3 funny story ideas for @Nate and his grandma&quot;.</p>
    </ToolPage>
  );
}
