/**
 * 어드민 로그인 세션 — 비밀번호 하나(ADMIN_PASSWORD) + 서명된 쿠키
 * Web Crypto만 써서 middleware(Edge)와 서버(Node) 양쪽에서 동작한다.
 */

export const SESSION_COOKIE = "jw_admin";
export const SESSION_DAYS = 30;

const encoder = new TextEncoder();

async function hmac(value: string): Promise<string> {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("[auth] ADMIN_SESSION_SECRET(32자 이상)가 없습니다.");
  }
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** 길이가 같을 때 끝까지 비교 (타이밍 공격 방지) */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** 쿠키 값: "만료시각.서명" */
export async function createSessionToken(): Promise<string> {
  const expires = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  return `${expires}.${await hmac(String(expires))}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const [expires, sig] = token.split(".");
  if (!expires || !sig || Number(expires) < Date.now()) return false;
  return safeEqual(sig, await hmac(expires));
}

export async function checkPassword(input: string): Promise<boolean> {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error("[auth] ADMIN_PASSWORD가 없습니다.");
  // 길이 차이로 새지 않도록 둘 다 서명해서 비교
  return safeEqual(await hmac(`pw:${input}`), await hmac(`pw:${password}`));
}
