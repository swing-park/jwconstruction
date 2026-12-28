"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { d1Query } from "@/lib/d1";
import { deleteObject, listObjects, presignUpload } from "@/lib/r2";
import {
  SESSION_COOKIE,
  SESSION_DAYS,
  checkPassword,
  createSessionToken,
  verifySessionToken,
} from "@/lib/auth";
import { PROJECTS_TAG } from "@/data/projects";
import { parseYouTubeUrl } from "@/lib/youtube";
import type { ServiceSlug } from "@/data/services";

const CATEGORIES: ServiceSlug[] = ["residential", "commercial", "maintenance"];
const PREFIX: Record<ServiceSlug, string> = { residential: "res", commercial: "com", maintenance: "mnt" };
const ID_PATTERN = /^(res|com|mnt)-\d+$/;
const PHOTO_PATTERN = /^\/images\/portfolio\/(residential|commercial|maintenance)\/[a-z]+-\d+\/[\w-]+\.jpg$/;

export type ActionResult = { ok: true } | { ok: false; error: string };

async function requireAdmin() {
  const ok = await verifySessionToken(cookies().get(SESSION_COOKIE)?.value);
  if (!ok) throw new Error("로그인이 필요합니다. 다시 로그인해 주세요.");
}

function isCategory(value: unknown): value is ServiceSlug {
  return typeof value === "string" && (CATEGORIES as string[]).includes(value);
}

/** 공개 페이지 캐시를 새로 고친다 */
function refreshSite(category: ServiceSlug, id?: string) {
  revalidateTag(PROJECTS_TAG);
  revalidatePath(`/portfolio/${category}`);
  if (id) revalidatePath(`/portfolio/${category}/${id}`);
  revalidatePath("/sitemap.xml");
}

/**
 * 사례 폴더에 실제로 있는 사진 목록 (R2)
 * 사례 ID는 카테고리마다 접두어가 달라(res/com/mnt) 겹치지 않지만, 카테고리를 바꾼 사례는
 * 예전 카테고리 폴더에도 사진이 있을 수 있어 세 폴더를 모두 본다
 */
async function listProjectObjects(id: string): Promise<string[]> {
  const lists = await Promise.all(CATEGORIES.map((c) => listObjects(`/images/portfolio/${c}/${id}/`)));
  return lists.flat();
}

/** R2 사진 삭제 — 실패한 것은 로그만 남긴다 (사이트에는 영향 없음) */
async function removeObjects(paths: string[]) {
  const results = await Promise.allSettled(paths.map((p) => deleteObject(p)));
  results.forEach((r, i) => {
    if (r.status === "rejected") console.error(`[admin] R2 삭제 실패 ${paths[i]}:`, r.reason);
  });
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다.";
}

// ───────── 로그인 ─────────

export async function login(
  _prev: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const ok = await checkPassword(String(formData.get("password") ?? ""));
  if (!ok) return { error: "비밀번호가 맞지 않습니다." };

  cookies().set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/admin") ? next : "/admin");
}

export async function logout() {
  cookies().delete(SESSION_COOKIE);
  redirect("/admin/login");
}

// ───────── 사례 ─────────

/** 새 사례(초안)를 만들고 편집 화면으로 이동. 사진이 없는 사례는 사이트에 보이지 않는다 */
export async function createDraft(formData: FormData) {
  await requireAdmin();
  const category = formData.get("category");
  if (!isCategory(category)) throw new Error("카테고리가 올바르지 않습니다.");

  const rows = await d1Query<{ id: string }>("SELECT id FROM projects WHERE category = ?", [category]);
  const max = rows.reduce((m, r) => Math.max(m, Number.parseInt(r.id.split("-")[1], 10) || 0), 0);
  const id = `${PREFIX[category]}-${String(max + 1).padStart(3, "0")}`;
  const [{ min }] = await d1Query<{ min: number | null }>(
    "SELECT MIN(sort_order) AS min FROM projects WHERE category = ?",
    [category],
  );

  // 새 사례는 목록 맨 앞
  await d1Query(
    "INSERT INTO projects (id, category, title, sort_order) VALUES (?, ?, ?, ?)",
    [id, category, "새 시공 사례", (min ?? 0) - 1],
  );
  redirect(`/admin/projects/${id}`);
}

export interface ProjectInput {
  id: string;
  category: ServiceSlug;
  title: string;
  size: string;
  location: string;
  description: string;
  photos: string[];
  cover: string;
  videoUrl: string;
}

export async function saveProject(input: ProjectInput): Promise<ActionResult> {
  try {
    await requireAdmin();
    if (!ID_PATTERN.test(input.id)) return { ok: false, error: "사례 ID가 올바르지 않습니다." };
    if (!isCategory(input.category)) return { ok: false, error: "카테고리를 골라 주세요." };
    const title = input.title.trim();
    if (!title) return { ok: false, error: "제목을 입력해 주세요." };
    if (!input.photos.every((p) => PHOTO_PATTERN.test(p))) {
      return { ok: false, error: "사진 경로가 올바르지 않습니다." };
    }
    const cover = input.photos.includes(input.cover) ? input.cover : (input.photos[0] ?? null);
    const videoUrl = input.videoUrl.trim();
    if (videoUrl && !parseYouTubeUrl(videoUrl)) {
      return { ok: false, error: "유튜브 영상 링크가 아니에요. 유튜브에서 '공유 → 링크 복사'한 주소를 넣어 주세요." };
    }

    const [old] = await d1Query<{ category: ServiceSlug; photos: string }>(
      "SELECT category, photos FROM projects WHERE id = ?",
      [input.id],
    );
    if (!old) return { ok: false, error: "사례를 찾을 수 없습니다. 이미 삭제됐을 수 있어요." };

    await d1Query(
      `UPDATE projects SET category = ?, title = ?, size = ?, location = ?, description = ?,
         photos = ?, cover = ?, video_url = ?, updated_at = datetime('now') WHERE id = ?`,
      [
        input.category,
        title,
        input.size.trim() || null,
        input.location.trim() || null,
        input.description.replace(/\r\n/g, "\n").trim(),
        JSON.stringify(input.photos),
        cover,
        videoUrl || null,
        input.id,
      ],
    );

    // 최종 사진 목록에 없는 파일은 R2에서도 지운다 — 저장 전에 올렸다가 뺀 사진,
    // 저장하지 않고 나가서 남은 사진까지 사례 폴더를 직접 보고 정리한다 (실패해도 저장은 된 상태라 기록만 남김)
    const keep = new Set(input.photos);
    let stored: string[];
    try {
      stored = await listProjectObjects(input.id);
    } catch (err) {
      console.error("[admin] R2 목록 조회 실패, 이전에 저장된 사진 기준으로만 정리:", err);
      stored = JSON.parse(old.photos) as string[];
    }
    await removeObjects(stored.filter((p) => !keep.has(p)));

    refreshSite(input.category, input.id);
    if (old.category !== input.category) refreshSite(old.category, input.id);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function deleteProject(id: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    if (!ID_PATTERN.test(id)) return { ok: false, error: "사례 ID가 올바르지 않습니다." };
    const [row] = await d1Query<{ category: ServiceSlug; photos: string }>(
      "SELECT category, photos FROM projects WHERE id = ?",
      [id],
    );
    if (!row) return { ok: true };
    await d1Query("DELETE FROM projects WHERE id = ?", [id]);
    // 저장된 사진 + 폴더에 남은 사진 모두 지운다
    const saved = JSON.parse(row.photos) as string[];
    const stored = await listProjectObjects(id).catch((err) => {
      console.error("[admin] R2 목록 조회 실패:", err);
      return [] as string[];
    });
    await removeObjects(Array.from(new Set([...saved, ...stored])));
    refreshSite(row.category, id);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

/** 목록 순서 저장 — ids 순서대로 0, 1, 2 ... */
export async function reorderProjects(category: ServiceSlug, ids: string[]): Promise<ActionResult> {
  try {
    await requireAdmin();
    if (!isCategory(category)) return { ok: false, error: "카테고리가 올바르지 않습니다." };
    if (ids.length === 0) return { ok: true };
    if (!ids.every((id) => ID_PATTERN.test(id))) return { ok: false, error: "사례 ID가 올바르지 않습니다." };
    // D1은 바인딩 파라미터가 100개까지라, 형식을 검사한 ID를 SQL에 바로 넣는다
    const cases = ids.map((id, i) => `WHEN '${id}' THEN ${i}`).join(" ");
    const list = ids.map((id) => `'${id}'`).join(", ");
    await d1Query(
      `UPDATE projects SET sort_order = CASE id ${cases} END WHERE category = ? AND id IN (${list})`,
      [category],
    );
    refreshSite(category);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

// ───────── 사진 업로드 ─────────

export type UploadTarget = { path: string; url: string };

/** 사진 count장을 올릴 서명 URL. 브라우저가 이 URL로 R2에 바로 올린다 */
export async function createUploadTargets(
  projectId: string,
  count: number,
): Promise<{ ok: true; targets: UploadTarget[] } | { ok: false; error: string }> {
  try {
    await requireAdmin();
    if (!ID_PATTERN.test(projectId)) return { ok: false, error: "사례 ID가 올바르지 않습니다." };
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      return { ok: false, error: "한 번에 100장까지 올릴 수 있어요." };
    }
    const [row] = await d1Query<{ category: ServiceSlug }>("SELECT category FROM projects WHERE id = ?", [
      projectId,
    ]);
    if (!row) return { ok: false, error: "사례를 찾을 수 없습니다." };

    const targets = await Promise.all(
      Array.from({ length: count }, async () => {
        const name = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
        const path = `/images/portfolio/${row.category}/${projectId}/${name}.jpg`;
        return { path, url: await presignUpload(path) };
      }),
    );
    return { ok: true, targets };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
