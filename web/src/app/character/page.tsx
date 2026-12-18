import { CharacterTool } from "@/components/create/CharacterTool";
import { ToolPage } from "@/components/ToolPage";

export const metadata = { title: "Character Creator — Zira" };

export default function Page() {
  return (
    <ToolPage>
      <CharacterTool />
    </ToolPage>
  );
}
