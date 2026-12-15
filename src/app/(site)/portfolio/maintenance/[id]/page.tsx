import { imageUrl } from "@/lib/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProject, getProjects } from "@/data/projects";
import { ProjectDetail } from "@/components/sections/ProjectDetail";

export async function generateStaticParams() {
  return (await getProjects("maintenance")).map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const project = await getProject("maintenance", params.id);
  if (!project) return {};
  const raw = [project.location, project.size, project.description.replace(/\n+/g, " ")].filter(Boolean).join(" · ");
  const description = raw.length > 160 ? raw.slice(0, 157) + "..." : raw;
  return {
    title: project.title,
    description,
    alternates: { canonical: `/portfolio/maintenance/${project.id}` },
    openGraph: { images: [{ url: imageUrl(project.cover), alt: project.title }] },
  };
}

export default async function MaintenanceDetailPage({ params }: { params: { id: string } }) {
  const project = await getProject("maintenance", params.id);
  if (!project) notFound();
  return <ProjectDetail project={project} />;
}
