import { notFound } from "next/navigation";
import { fetchProjectsFresh } from "@/data/projects";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { ProjectForm } from "@/components/admin/ProjectForm";

export const dynamic = "force-dynamic";

export default async function AdminProjectPage({ params }: { params: { id: string } }) {
  const project = (await fetchProjectsFresh()).find((p) => p.id === params.id);
  if (!project) notFound();

  return (
    <>
      <AdminHeader />
      <div className="max-w-5xl mx-auto px-5 py-8">
        <ProjectForm project={project} />
      </div>
    </>
  );
}
