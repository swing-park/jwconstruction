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
