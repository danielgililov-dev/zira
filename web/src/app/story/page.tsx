import { StoryTool } from "@/components/create/StoryTool";
import { str, ToolPage } from "@/components/ToolPage";

export const metadata = { title: "Full Video — Zira" };

export default async function Page(props: PageProps<"/story">) {
  const sp = await props.searchParams;
  return (
    <ToolPage>
      <StoryTool initialRef={str(sp.ref)} />
    </ToolPage>
  );
}
