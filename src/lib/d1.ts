import "server-only";

/**
 * Cloudflare D1 HTTP API 클라이언트
 * 사이트는 Vercel에서 돌기 때문에 D1을 직접 바인딩하지 못하고 REST API로 쿼리한다.
 * 공개 페이지는 tags를 넘겨 결과를 캐시하므로 방문자 요청마다 D1을 부르지 않는다.
 * (어드민에서 저장하면 같은 태그로 캐시를 새로 고친다)
 * tags가 없으면 캐시하지 않는다 — 어드민 화면·서버 액션용
 */

type D1Value = string | number | null;

interface D1Response<T> {
  success: boolean;
  errors: { code: number; message: string }[];
  result: { results: T[]; success: boolean }[];
}

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`[d1] 환경변수 ${name}가 없습니다. .env.example을 참고해 주세요.`);
  return value;
}

export async function d1Query<T = Record<string, unknown>>(
  sql: string,
  params: D1Value[] = [],
  options: { tags?: string[] } = {},
): Promise<T[]> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${env("CLOUDFLARE_ACCOUNT_ID")}/d1/database/${env("D1_DATABASE_ID")}/query`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env("CLOUDFLARE_D1_TOKEN")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql, params }),
    ...(options.tags ? { cache: "force-cache", next: { tags: options.tags } } : { cache: "no-store" }),
  });
  const data = (await res.json()) as D1Response<T>;
  if (!res.ok || !data.success) {
    const message = data.errors?.map((e) => e.message).join(", ") || res.statusText;
    throw new Error(`[d1] 쿼리 실패: ${message}`);
  }
  return data.result[0]?.results ?? [];
}
