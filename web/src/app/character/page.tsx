import { CharacterTool } from "@/components/create/CharacterTool";
import { str, ToolPage } from "@/components/ToolPage";

export const metadata = { title: "Characters — Zira" };

export default async function Page(props: PageProps<"/character">) {
  const sp = await props.searchParams;
  return (
    <ToolPage wide>
      <CharacterTool fromPhoto={str(sp.from) === "photo"} />
    </ToolPage>
  );
}
