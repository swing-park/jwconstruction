/**
 * 사진 주소 — Cloudflare R2 + Image Transformations
 *
 * 사진은 R2 버킷에 원본(또는 큰 JPG)으로 올리고, 방문자에게는 Cloudflare가
 * 요청 시점에 크기를 줄이고 WebP/AVIF로 바꿔서 내보낸다 (/cdn-cgi/image/...).
 * 한 번 만든 결과는 Cloudflare 캐시에 남으므로 두 번째부터는 바로 나간다.
 *
 * R2 키는 사이트 경로에서 맨 앞 "/"만 뺀 것과 같다.
 *   /images/portfolio/residential/res-036/1.jpg → R2 키 images/portfolio/residential/res-036/1.jpg
 *
 * 무료 플랜은 "서로 다른 변환" 월 5,000건까지라서, 크기를 아래 두 단계로만 만든다.
 * (사진 1장당 최대 2건 → 사진 800장 기준 약 1,600건)
 */

/** R2 버킷에 연결한 도메인 (Cloudflare zone이어야 변환이 동작) */
const IMAGE_BASE_URL = "https://img.jwconstruction.co.kr";

/** 만들 크기 단계 — 썸네일·카드용 800, 슬라이더·히어로용 1920 */
const WIDTHS = [800, 1920] as const;

function snapWidth(width: number): number {
  return WIDTHS.find((w) => width <= w) ?? WIDTHS[WIDTHS.length - 1];
}

/** 사이트 경로(/images/...)를 R2 이미지 주소로 바꾼다 */
export function imageUrl(path: string, width: number = 1920, quality: number = 75): string {
  const key = path.startsWith("/") ? path : `/${path}`;
  const options = [
    `width=${snapWidth(width)}`,
    `quality=${quality}`,
    "fit=scale-down", // 원본보다 크게 늘리지 않음
    "format=auto", // 브라우저에 맞춰 AVIF/WebP/JPEG
    "onerror=redirect", // 변환 실패(한도 초과 등) 시 원본으로
  ].join(",");
  return `${IMAGE_BASE_URL}/cdn-cgi/image/${options}${key}`;
}

/**
 * next/image 커스텀 로더 (next.config.mjs의 images.loaderFile)
 * Next.js가 기본 내보내기(default export)를 요구해서 이 함수만 예외로 default export.
 */
export default function r2ImageLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  return imageUrl(src, width, quality ?? 75);
}
