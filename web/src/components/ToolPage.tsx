import { Footer } from "./Footer";

export function ToolPage({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <>
      <main className="relative flex-1 overflow-hidden">
        <div className="pointer-events-none absolute left-1/2 top-[-220px] h-[440px] w-[900px] -translate-x-1/2 rounded-full bg-[#8183f4]/12 blur-[140px]" />
        <div className={`relative mx-auto w-full px-4 pb-32 ${wide ? "max-w-[1400px] pt-4 md:px-6 lg:pb-8" : "max-w-2xl pt-8 md:pt-12"}`}>{children}</div>
      </main>
      <Footer />
    </>
  );
}

export function str(v: string | string[] | undefined, max = 500) {
  return typeof v === "string" ? v.slice(0, max) : undefined;
}
