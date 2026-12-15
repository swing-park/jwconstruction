"use client";

import { useState } from "react";
import Image from "next/image";
import { parseYouTubeUrl, youTubeEmbedUrl, youTubeThumbnail } from "@/lib/youtube";

interface Props {
  url: string;
  title: string;
}

/**
 * 시공 완료 영상 (유튜브)
 * 처음에는 썸네일만 보여 주고, 재생 버튼을 누를 때 유튜브 플레이어를 불러온다
 * — 페이지를 열 때 유튜브 스크립트(약 1MB)를 받지 않아 상세페이지가 느려지지 않는다
 */
export function ProjectVideo({ url, title }: Props) {
  const [playing, setPlaying] = useState(false);
  const video = parseYouTubeUrl(url);
  if (!video) return null;

  // 쇼츠는 세로(9:16), 일반 영상은 가로(16:9)
  const frame = video.isShort
    ? "relative aspect-[9/16] w-full max-w-[360px] mx-auto"
    : "relative aspect-video w-full";

  return (
    <div className={`${frame} bg-black rounded-md overflow-hidden`}>
      {playing ? (
        <iframe
          src={youTubeEmbedUrl(video.id)}
          title={`${title} 시공 완료 영상`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 w-full h-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`${title} 시공 완료 영상 재생`}
          className="group absolute inset-0 w-full h-full"
        >
          <Image
            src={youTubeThumbnail(video.id)}
            alt={`${title} 시공 완료 영상`}
            fill
            unoptimized // 유튜브 썸네일은 R2가 아니라 유튜브에서 바로 받는다
            className="object-cover opacity-90 group-hover:opacity-100 transition-opacity"
          />
          <span className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors" />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center w-16 h-16 md:w-20 md:h-20 rounded-full bg-white/90 group-hover:bg-white shadow-lg transition-colors">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" className="text-brand-dark ml-1" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
