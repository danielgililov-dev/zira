import { VideoTool } from "@/components/create/VideoTool";
import { str, ToolPage } from "@/components/ToolPage";

export const metadata = { title: "Video Generator — Zira" };

export default async function Page(props: PageProps<"/video">) {
  const sp = await props.searchParams;
  return (
    <ToolPage>
      <VideoTool initialRef={str(sp.ref)} initialPrompt={str(sp.prompt)} />
    </ToolPage>
  );
}
