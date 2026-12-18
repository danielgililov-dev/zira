import { Footer } from "./Footer";

export function ToolPage({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="relative flex-1 overflow-hidden">
        <div className="pointer-events-none absolute left-1/2 top-[-220px] h-[440px] w-[900px] -translate-x-1/2 rounded-full bg-[#8183f4]/12 blur-[140px]" />
        <div className="relative mx-auto w-full max-w-2xl px-4 pb-32 pt-8 md:pt-12">{children}</div>
      </main>
      <Footer />
    </>
  );
}

export function str(v: string | string[] | undefined) {
  return typeof v === "string" ? v.slice(0, 500) : undefined;
}
