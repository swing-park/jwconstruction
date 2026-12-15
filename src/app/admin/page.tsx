import Link from "next/link";
import { fetchProjectsFresh } from "@/data/projects";
import type { ServiceSlug } from "@/data/services";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { ProjectList } from "@/components/admin/ProjectList";
import { createDraft } from "./actions";

export const dynamic = "force-dynamic";

const TABS: { slug: ServiceSlug; label: string }[] = [
  { slug: "residential", label: "주거" },
  { slug: "commercial", label: "상업" },
  { slug: "maintenance", label: "유지관리" },
];

export default async function AdminHomePage({ searchParams }: { searchParams: { category?: string } }) {
  const category = TABS.find((t) => t.slug === searchParams.category)?.slug ?? "residential";
  const projects = await fetchProjectsFresh(category);

  return (
    <>
      <AdminHeader />
      <div className="max-w-5xl mx-auto px-5 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <nav className="flex gap-1 bg-white border border-brand-border rounded-md p-1">
            {TABS.map((tab) => (
              <Link
                key={tab.slug}
                href={`/admin?category=${tab.slug}`}
                className={`min-h-[40px] px-4 inline-flex items-center rounded text-sm ${
                  tab.slug === category ? "bg-brand-dark text-white" : "text-brand-body hover:bg-brand-offwhite"
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
          <form action={createDraft}>
            <input type="hidden" name="category" value={category} />
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-md bg-brand-teal text-white text-sm hover:opacity-90"
            >
              + 새 사례
            </button>
          </form>
        </div>

        <ProjectList key={category} category={category} projects={projects} />
      </div>
    </>
  );
}
