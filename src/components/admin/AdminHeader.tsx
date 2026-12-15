import Link from "next/link";
import { logout } from "@/app/admin/actions";

export function AdminHeader() {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-brand-border">
      <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
        <Link href="/admin" className="text-sm font-semibold text-brand-dark">
          진우건설 어드민
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/" target="_blank" className="text-brand-muted hover:text-brand-dark">
            사이트 보기
          </Link>
          <form action={logout}>
            <button type="submit" className="text-brand-muted hover:text-brand-dark">
              로그아웃
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
