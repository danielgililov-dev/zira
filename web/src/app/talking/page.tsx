import { TalkingTool } from "@/components/create/TalkingTool";
import { str, ToolPage } from "@/components/ToolPage";

export const metadata = { title: "Talking Video — Zira" };

export default async function Page(props: PageProps<"/talking">) {
  const sp = await props.searchParams;
  return (
    <ToolPage>
      <TalkingTool initialRef={str(sp.ref)} />
    </ToolPage>
  );
}
