import "server-only";
import { AwsClient } from "aws4fetch";

/**
 * R2 (S3 호환 API) — 어드민 사진 업로드용 서명 URL 발급과 삭제
 * 브라우저가 서명 URL로 R2에 바로 올리므로 사진이 Vercel 서버를 거치지 않는다.
 */

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`[r2] 환경변수 ${name}가 없습니다. .env.example을 참고해 주세요.`);
  return value;
}

function client() {
  return new AwsClient({
    accessKeyId: env("R2_ACCESS_KEY_ID"),
    secretAccessKey: env("R2_SECRET_ACCESS_KEY"),
    service: "s3",
    region: "auto",
  });
}

/** 사이트 경로(/images/...) → R2 객체 주소 */
function objectUrl(path: string): URL {
  const key = path.replace(/^\/+/, "");
  return new URL(
    `https://${env("CLOUDFLARE_ACCOUNT_ID")}.r2.cloudflarestorage.com/${env("R2_BUCKET")}/${key}`,
  );
}

/** 10분 동안 쓸 수 있는 업로드(PUT) 서명 URL */
export async function presignUpload(path: string): Promise<string> {
  const url = objectUrl(path);
  url.searchParams.set("X-Amz-Expires", "600");
  const signed = await client().sign(new Request(url, { method: "PUT" }), {
    aws: { signQuery: true },
  });
  return signed.url;
}

/** 사진 삭제 (없는 사진이어도 성공으로 본다) */
export async function deleteObject(path: string): Promise<void> {
  const res = await client().fetch(objectUrl(path), { method: "DELETE" });
  if (!res.ok && res.status !== 404) {
    throw new Error(`[r2] 삭제 실패 ${path}: ${res.status}`);
  }
}

/** XML 응답에서 태그 값 꺼내기 (R2 목록 응답 전용, 단순 구조라 정규식으로 충분) */
function xmlValues(xml: string, tag: string): string[] {
  const unescape = (v: string) =>
    v.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  return Array.from(xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, "g")), (m) => unescape(m[1]));
}

/** 폴더(prefix) 안에 있는 사진 경로 목록 — 예: "/images/portfolio/residential/res-036/" */
export async function listObjects(prefixPath: string): Promise<string[]> {
  const prefix = prefixPath.replace(/^\/+/, "");
  const paths: string[] = [];
  let token: string | undefined;
  do {
    const url = new URL(`https://${env("CLOUDFLARE_ACCOUNT_ID")}.r2.cloudflarestorage.com/${env("R2_BUCKET")}`);
    url.searchParams.set("list-type", "2");
    url.searchParams.set("prefix", prefix);
    if (token) url.searchParams.set("continuation-token", token);
    const res = await client().fetch(url, { method: "GET" });
    if (!res.ok) throw new Error(`[r2] 목록 조회 실패 ${prefix}: ${res.status}`);
    const xml = await res.text();
    paths.push(...xmlValues(xml, "Key").map((key) => `/${key}`));
    token = xmlValues(xml, "IsTruncated")[0] === "true" ? xmlValues(xml, "NextContinuationToken")[0] : undefined;
  } while (token);
  return paths;
}
