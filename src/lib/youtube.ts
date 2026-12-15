/**
 * 유튜브 링크 해석 — 어드민 입력 검증과 상세페이지 영상 표시에 같이 쓴다
 * 지원: youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID, /embed/ID, /live/ID (m.·www. 포함)
 */

export interface YouTubeVideo {
  id: string;
  isShort: boolean; // 쇼츠(세로 영상)
}

const ID = /^[\w-]{11}$/;

export function parseYouTubeUrl(input: string | null | undefined): YouTubeVideo | null {
  const raw = input?.trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.)/, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let id: string | undefined;
  let isShort = false;

  if (host === "youtu.be") {
    id = parts[0];
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parts[0] === "watch") id = url.searchParams.get("v") ?? undefined;
    else if (["shorts", "embed", "live", "v"].includes(parts[0])) {
      id = parts[1];
      isShort = parts[0] === "shorts";
    }
  }

  return id && ID.test(id) ? { id, isShort } : null;
}

/** 영상 썸네일 (유튜브 제공, 480×360) */
export function youTubeThumbnail(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/** 쿠키를 남기지 않는 유튜브 임베드 주소 */
export function youTubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
}
