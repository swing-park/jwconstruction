import { d1Query } from "@/lib/d1";
import type { ServiceSlug } from "./services";

/**
 * 포트폴리오 사례 — 데이터는 Cloudflare D1(projects 테이블)에 있고 /admin에서 관리한다.
 * 공개 페이지는 캐시된 결과를 쓰고, 어드민에서 저장하면 태그 "projects"로 캐시를 새로 고친다.
 */

export interface Project {
  id: string;
  category: ServiceSlug;
  title: string;
  size?: string;
  location?: string;
  description: string;
  photos: string[]; // 사진 경로 (/images/portfolio/...), 순서 = 표시 순서
  cover: string; // 대표 사진 경로 (목록 카드·SNS 공유 이미지)
  videoUrl?: string; // 시공 완료 영상 유튜브 링크 (선택)
  sortOrder: number;
}

export const PROJECTS_TAG = "projects";

interface ProjectRow {
  id: string;
  category: ServiceSlug;
  title: string;
  size: string | null;
  location: string | null;
  description: string;
  photos: string;
  cover: string | null;
  video_url: string | null;
  sort_order: number;
}

function toProject(row: ProjectRow): Project {
  const photos = JSON.parse(row.photos) as string[];
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    size: row.size ?? undefined,
    location: row.location ?? undefined,
    description: row.description,
    photos,
    cover: row.cover && photos.includes(row.cover) ? row.cover : (photos[0] ?? ""),
    videoUrl: row.video_url ?? undefined,
    sortOrder: row.sort_order,
  };
}

/** 캐시 없이 D1에서 바로 읽기 (어드민용) */
export async function fetchProjectsFresh(category?: ServiceSlug): Promise<Project[]> {
  const rows = category
    ? await d1Query<ProjectRow>(
        "SELECT * FROM projects WHERE category = ? ORDER BY sort_order, id DESC",
        [category],
      )
    : await d1Query<ProjectRow>("SELECT * FROM projects ORDER BY category, sort_order, id DESC");
  return rows.map(toProject);
}

/** 사이트에 보여줄 사례 (캐시됨, 사진이 한 장도 없는 사례는 숨김) */
export async function getProjects(category?: ServiceSlug): Promise<Project[]> {
  const rows = await d1Query<ProjectRow>(
    "SELECT * FROM projects ORDER BY category, sort_order, id DESC",
    [],
    { tags: [PROJECTS_TAG] },
  );
  const all = rows.map(toProject).filter((p) => p.photos.length > 0);
  return category ? all.filter((p) => p.category === category) : all;
}

export async function getProject(category: ServiceSlug, id: string): Promise<Project | undefined> {
  return (await getProjects(category)).find((p) => p.id === id);
}
