import { FirstRun } from "@/components/create/FirstRun";
import { ToolPage } from "@/components/ToolPage";

export const metadata = { title: "Your first video — Zira" };

export default function StartPage() {
  return (
    <ToolPage>
      <FirstRun />
    </ToolPage>
  );
}
