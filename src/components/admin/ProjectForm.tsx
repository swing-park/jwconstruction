"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { Project } from "@/data/projects";
import type { ServiceSlug } from "@/data/services";
import { createUploadTargets, deleteProject, saveProject } from "@/app/admin/actions";
import { prepareImage } from "@/lib/prepare-image";
import { parseYouTubeUrl, youTubeThumbnail } from "@/lib/youtube";
import { moveItem, useSortable } from "./useSortable";

const CATEGORY_OPTIONS: { value: ServiceSlug; label: string }[] = [
  { value: "residential", label: "주거 인테리어" },
  { value: "commercial", label: "상업 인테리어" },
  { value: "maintenance", label: "시설물 유지관리" },
];

const inputClass =
  "w-full min-h-[44px] px-3 rounded-md border border-brand-border bg-white focus:outline-none focus:border-brand-teal";

/** 동시에 limit개씩 실행 */
async function runPool<T>(items: T[], limit: number, worker: (item: T, index: number) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        await worker(items[i], i);
      }
    }),
  );
}

export function ProjectForm({ project }: { project: Project }) {
  const router = useRouter();
  const [category, setCategory] = useState<ServiceSlug>(project.category);
  const [title, setTitle] = useState(project.title);
  const [size, setSize] = useState(project.size ?? "");
  const [location, setLocation] = useState(project.location ?? "");
  const [description, setDescription] = useState(project.description);
  const [videoUrl, setVideoUrl] = useState(project.videoUrl ?? "");
  const [photos, setPhotos] = useState<string[]>(project.photos);
  const [cover, setCover] = useState(project.cover);
  const [dirty, setDirty] = useState(false);
  const [upload, setUpload] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const touch = () => {
    setDirty(true);
    setMessage(null);
  };

  // 저장 안 하고 나가려 하면 경고
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const updatePhotos = (next: string[]) => {
    setPhotos(next);
    if (!next.includes(cover)) setCover(next[0] ?? "");
    touch();
  };
  const { itemProps, overIndex } = useSortable(photos, updatePhotos);

  async function handleFiles(files: FileList | File[]) {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (list.length === 0 || upload) return;
    setMessage(null);
    setUpload({ done: 0, total: list.length });

    const result = await createUploadTargets(project.id, list.length);
    if (!result.ok) {
      setUpload(null);
      setMessage({ type: "error", text: result.error });
      return;
    }

    const uploaded: (string | null)[] = new Array(list.length).fill(null);
    const errors: string[] = [];
    await runPool(list, 3, async (file, i) => {
      try {
        const blob = await prepareImage(file);
        const target = result.targets[i];
        const res = await fetch(target.url, {
          method: "PUT",
          body: blob,
          headers: { "content-type": "image/jpeg" },
        });
        if (!res.ok) throw new Error(`${file.name}: 업로드 실패 (${res.status})`);
        uploaded[i] = target.path;
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `${file.name}: 업로드 실패`);
      } finally {
        setUpload((u) => (u ? { ...u, done: u.done + 1 } : u));
      }
    });

    // 고른 순서대로 뒤에 붙인다
    const added = uploaded.filter((p): p is string => p !== null);
    setPhotos((prev) => {
      const next = [...prev, ...added];
      setCover((c) => (c && next.includes(c) ? c : (next[0] ?? "")));
      return next;
    });
    if (added.length > 0) touch();
    setUpload(null);
    if (errors.length > 0) {
      setMessage({ type: "error", text: errors.join("\n") });
    } else {
      setMessage({ type: "ok", text: `사진 ${added.length}장을 올렸어요. "저장"을 눌러야 사이트에 반영됩니다.` });
    }
  }

  function handleSave() {
    startSaving(async () => {
      const result = await saveProject({
        id: project.id,
        category,
        title,
        size,
        location,
        description,
        photos,
        cover,
        videoUrl,
      });
      if (result.ok) {
        setDirty(false);
        setMessage({
          type: "ok",
          text: photos.length > 0 ? "저장했어요. 사이트에 바로 반영됩니다." : "저장했어요. 사진이 없어서 사이트에는 아직 안 보여요.",
        });
        router.refresh();
      } else {
        setMessage({ type: "error", text: result.error });
      }
    });
  }

  function handleDelete() {
    if (!window.confirm(`"${title}" 사례와 사진 ${photos.length}장을 삭제할까요? 되돌릴 수 없어요.`)) return;
    startSaving(async () => {
      const result = await deleteProject(project.id);
      if (result.ok) {
        setDirty(false);
        router.push(`/admin?category=${project.category}`);
        router.refresh();
      } else {
        setMessage({ type: "error", text: result.error });
      }
    });
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/admin?category=${project.category}`} className="text-sm text-brand-muted hover:text-brand-dark">
          ← 목록으로
        </Link>
        <div className="flex items-center gap-2">
          {photos.length > 0 && !dirty && (
            <Link
              href={`/portfolio/${category}/${project.id}`}
              target="_blank"
              className="min-h-[44px] px-4 inline-flex items-center rounded-md border border-brand-border text-sm bg-white"
            >
              사이트에서 보기
            </Link>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !!upload}
            className="min-h-[44px] px-6 rounded-md bg-brand-dark text-white text-sm disabled:opacity-50"
          >
            {saving ? "저장 중..." : dirty ? "저장" : "저장됨"}
          </button>
        </div>
      </div>

      {message && (
        <p
          className={`whitespace-pre-line text-sm rounded-md px-4 py-3 ${
            message.type === "ok" ? "bg-teal-50 text-brand-teal" : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </p>
      )}

      {/* 기본 정보 */}
      <section className="bg-white border border-brand-border rounded-lg p-5 md:p-6 space-y-4">
        <p className="text-xs text-brand-muted">사례 ID {project.id}</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block">
            <span className="block text-xs text-brand-muted mb-1.5">카테고리</span>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as ServiceSlug);
                touch();
              }}
              className={inputClass}
            >
              {CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-xs text-brand-muted mb-1.5">평수 (선택)</span>
            <input value={size} onChange={(e) => (setSize(e.target.value), touch())} placeholder="24평" className={inputClass} />
          </label>
          <label className="block">
            <span className="block text-xs text-brand-muted mb-1.5">위치 (선택)</span>
            <input
              value={location}
              onChange={(e) => (setLocation(e.target.value), touch())}
              placeholder="서울 노원구"
              className={inputClass}
            />
          </label>
        </div>
        <label className="block">
          <span className="block text-xs text-brand-muted mb-1.5">제목</span>
          <input value={title} onChange={(e) => (setTitle(e.target.value), touch())} className={inputClass} />
        </label>
        <label className="block">
          <span className="block text-xs text-brand-muted mb-1.5">설명 (줄바꿈 그대로 사이트에 보여요)</span>
          <textarea
            value={description}
            onChange={(e) => (setDescription(e.target.value), touch())}
            rows={14}
            className={`${inputClass} py-3 leading-relaxed`}
          />
        </label>
        <div>
          <label className="block">
            <span className="block text-xs text-brand-muted mb-1.5">
              시공 완료 영상 (선택) — 유튜브에서 “공유 → 링크 복사”한 주소
            </span>
            <input
              value={videoUrl}
              onChange={(e) => (setVideoUrl(e.target.value), touch())}
              placeholder="https://youtu.be/..."
              inputMode="url"
              className={inputClass}
            />
          </label>
          {videoUrl.trim() &&
            (() => {
              const video = parseYouTubeUrl(videoUrl);
              return video ? (
                <div className="mt-2 flex items-center gap-3">
                  <div className="relative w-28 aspect-video rounded overflow-hidden bg-black flex-shrink-0">
                    <Image src={youTubeThumbnail(video.id)} alt="" fill unoptimized className="object-cover" />
                  </div>
                  <p className="text-xs text-brand-teal">
                    {video.isShort ? "쇼츠(세로) 영상" : "영상"}이 상세페이지 설명 위에 표시돼요.
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs text-red-600">유튜브 영상 링크가 아니에요.</p>
              );
            })()}
        </div>
      </section>

      {/* 사진 */}
      <section className="bg-white border border-brand-border rounded-lg p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-brand-dark">사진 {photos.length}장</h2>
            <p className="text-xs text-brand-muted mt-1">
              끌어서 순서 변경 · ★ 대표 사진(목록 카드·SNS 공유) · 위치 정보는 자동으로 지워져요
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={!!upload}
            className="min-h-[44px] px-5 rounded-md bg-brand-teal text-white text-sm disabled:opacity-50"
          >
            {upload ? `올리는 중 ${upload.done}/${upload.total}` : "+ 사진 추가"}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*,.heic,.heif"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files) void handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        <div
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes("Files")) e.preventDefault();
          }}
          onDrop={(e) => {
            if (e.dataTransfer.files.length > 0) {
              e.preventDefault();
              void handleFiles(e.dataTransfer.files);
            }
          }}
          className="min-h-[160px] rounded-md border-2 border-dashed border-brand-border p-3"
        >
          {photos.length === 0 ? (
            <p className="text-center text-sm text-brand-muted py-12">사진을 여기로 끌어다 놓거나 “+ 사진 추가”를 눌러 주세요</p>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {photos.map((path, i) => (
                <li
                  key={path}
                  {...itemProps(i)}
                  className={`relative group rounded-md overflow-hidden border-2 cursor-grab active:cursor-grabbing ${
                    overIndex === i ? "border-brand-teal" : path === cover ? "border-amber-400" : "border-transparent"
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-brand-offwhite">
                    <Image src={path} alt="" fill sizes="240px" className="object-cover" draggable={false} />
                  </div>
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/50 text-white text-[11px] tabular-nums">
                    {i + 1}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 p-1.5 bg-gradient-to-t from-black/60 to-transparent">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        aria-label="앞으로"
                        onClick={() => updatePhotos(moveItem(photos, i, i - 1))}
                        className="w-8 h-8 rounded bg-white/90 text-sm"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        aria-label="뒤로"
                        onClick={() => updatePhotos(moveItem(photos, i, i + 1))}
                        className="w-8 h-8 rounded bg-white/90 text-sm"
                      >
                        →
                      </button>
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        aria-label="대표 사진으로"
                        onClick={() => (setCover(path), touch())}
                        className={`w-8 h-8 rounded text-sm ${path === cover ? "bg-amber-400 text-white" : "bg-white/90"}`}
                      >
                        ★
                      </button>
                      <button
                        type="button"
                        aria-label="사진 빼기"
                        onClick={() => updatePhotos(photos.filter((p) => p !== path))}
                        className="w-8 h-8 rounded bg-white/90 text-sm text-red-600"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="text-xs text-brand-muted mt-3">뺀 사진은 “저장”할 때 저장소에서도 지워져요.</p>
      </section>

      {/* 삭제 */}
      <section className="flex justify-end">
        <button
          type="button"
          onClick={handleDelete}
          disabled={saving || !!upload}
          className="min-h-[44px] px-4 text-sm text-red-600 hover:underline disabled:opacity-50"
        >
          이 사례 삭제
        </button>
      </section>
    </div>
  );
}
