import { ImageTool } from "@/components/create/ImageTool";
import { str, ToolPage } from "@/components/ToolPage";
import { PROMPT_MAX } from "@/lib/plans";

export const metadata = { title: "Image Generator — Zira" };

export default async function Page(props: PageProps<"/image">) {
  const sp = await props.searchParams;
  return (
    <ToolPage wide>
      <ImageTool initialRef={str(sp.ref)} initialPrompt={str(sp.prompt, PROMPT_MAX)} />
    </ToolPage>
  );
}
