import { VideoTool } from "@/components/create/VideoTool";
import { str, ToolPage } from "@/components/ToolPage";
import { VIDEO_PROMPT_MAX } from "@/lib/plans";

export const metadata = { title: "Video Generator — Zira" };

export default async function Page(props: PageProps<"/video">) {
  const sp = await props.searchParams;
  return (
    <ToolPage wide>
      <VideoTool initialRef={str(sp.ref)} initialPrompt={str(sp.prompt, VIDEO_PROMPT_MAX)} />
    </ToolPage>
  );
}
