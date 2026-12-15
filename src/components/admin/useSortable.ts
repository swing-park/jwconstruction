"use client";

import { useRef, useState } from "react";

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * 드래그로 순서를 바꾸는 목록 (라이브러리 없이 HTML5 드래그 사용)
 * 모바일은 드래그가 불편하므로 화살표 버튼(moveItem)도 같이 쓴다.
 */
export function useSortable<T>(items: T[], onChange: (next: T[]) => void) {
  const dragIndex = useRef<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  function itemProps(index: number) {
    return {
      draggable: true,
      onDragStart: (e: React.DragEvent) => {
        dragIndex.current = index;
        e.dataTransfer.effectAllowed = "move";
      },
      onDragOver: (e: React.DragEvent) => {
        if (dragIndex.current === null) return;
        e.preventDefault();
        setOverIndex(index);
      },
      onDragLeave: () => setOverIndex((i) => (i === index ? null : i)),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        if (dragIndex.current !== null) onChange(moveItem(items, dragIndex.current, index));
        dragIndex.current = null;
        setOverIndex(null);
      },
      onDragEnd: () => {
        dragIndex.current = null;
        setOverIndex(null);
      },
    };
  }

  return { itemProps, overIndex };
}
