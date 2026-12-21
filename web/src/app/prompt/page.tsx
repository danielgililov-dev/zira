import { PromptTool } from "@/components/create/PromptTool";
import { ToolPage } from "@/components/ToolPage";

export const metadata = { title: "Prompt Assistant — Zira" };

export default function PromptPage() {
  return (
    <ToolPage wide>
      <PromptTool />
    </ToolPage>
  );
}
