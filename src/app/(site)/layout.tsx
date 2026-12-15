import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

/** 사이트 공통 레이아웃 — Header + Footer (어드민에는 적용되지 않음) */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="flex-1 pt-16 lg:pt-20">{children}</main>
      <Footer />
    </>
  );
}
