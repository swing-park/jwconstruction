/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // 사진은 scripts/optimize-images.mjs(npm run images)로 미리 줄여서 public/에 넣는다.
    // Vercel 이미지 최적화는 Hobby 플랜 월 한도를 넘으면 402로 이미지가 깨지므로 쓰지 않는다.
    unoptimized: true,
  },
  // 정적 생성(SSG) 기본
  output: undefined,
};

export default nextConfig;
