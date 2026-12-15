"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Project } from "@/data/projects";
import type { ServiceSlug } from "@/data/services";
import { reorderProjects } from "@/app/admin/actions";
import { moveItem, useSortable } from "./useSortable";

interface Props {
  category: ServiceSlug;
  projects: Project[];
}

export function ProjectList({ category, projects }: Props) {
  const [items, setItems] = useState(projects);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const update = (next: Project[]) => {
    setItems(next);
    setDirty(true);
    setMessage(null);
  };
  const { itemProps, overIndex } = useSortable(items, update);

  function saveOrder() {
    startTransition(async () => {
      const result = await reorderProjects(category, items.map((p) => p.id));
      if (result.ok) {
        setDirty(false);
        setMessage("순서를 저장했어요. 사이트에 바로 반영됩니다.");
      } else {
        setMessage(result.error);
      }
    });
  }

  if (items.length === 0) {
    return <p className="text-center text-brand-muted py-20">아직 사례가 없어요. “+ 새 사례”로 추가해 주세요.</p>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3 min-h-[44px]">
        <p className="text-xs text-brand-muted">
          {items.length}건 · 끌어서 놓거나 화살표로 사이트 목록 순서를 바꿀 수 있어요
        </p>
        {dirty && (
          <button
            type="button"
            onClick={saveOrder}
            disabled={pending}
            className="min-h-[40px] px-4 rounded-md bg-brand-dark text-white text-sm disabled:opacity-50"
          >
            {pending ? "저장 중..." : "순서 저장"}
          </button>
        )}
      </div>
      {message && <p className="text-sm text-brand-teal mb-3">{message}</p>}

      <ul className="space-y-2">
        {items.map((project, i) => (
          <li
            key={project.id}
            {...itemProps(i)}
            className={`flex items-center gap-3 bg-white border rounded-md p-2 pr-3 cursor-grab active:cursor-grabbing ${
              overIndex === i ? "border-brand-teal" : "border-brand-border"
            }`}
          >
            <div className="relative w-20 aspect-[4/3] flex-shrink-0 bg-brand-offwhite rounded overflow-hidden">
              {project.cover && (
                <Image src={project.cover} alt="" fill sizes="80px" className="object-cover" draggable={false} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-brand-muted">
                {project.id} · 사진 {project.photos.length}장
                {project.photos.length === 0 && <span className="ml-1 text-red-600">· 사진 없음(사이트에 안 보임)</span>}
              </p>
              <Link
                href={`/admin/projects/${project.id}`}
                className="block text-sm font-medium text-brand-dark truncate hover:text-brand-teal"
              >
                {project.title}
              </Link>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                aria-label="위로"
                onClick={() => update(moveItem(items, i, i - 1))}
                disabled={i === 0}
                className="w-9 h-9 rounded border border-brand-border text-brand-muted hover:text-brand-dark disabled:opacity-30"
              >
                ↑
              </button>
              <button
                type="button"
                aria-label="아래로"
                onClick={() => update(moveItem(items, i, i + 1))}
                disabled={i === items.length - 1}
                className="w-9 h-9 rounded border border-brand-border text-brand-muted hover:text-brand-dark disabled:opacity-30"
              >
                ↓
              </button>
              <Link
                href={`/admin/projects/${project.id}`}
                className="h-9 px-3 inline-flex items-center rounded border border-brand-border text-sm text-brand-body hover:text-brand-dark"
              >
                편집
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
