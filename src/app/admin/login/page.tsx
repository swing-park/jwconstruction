import { LoginForm } from "@/components/admin/LoginForm";

export default function AdminLoginPage({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-5">
      <div className="w-full max-w-sm bg-white border border-brand-border rounded-lg p-8">
        <p className="text-[10px] tracking-[0.25em] text-brand-teal uppercase mb-2">JW Construction</p>
        <h1 className="text-xl font-semibold text-brand-dark mb-6">어드민 로그인</h1>
        <LoginForm next={searchParams.next ?? "/admin"} />
      </div>
    </div>
  );
}
