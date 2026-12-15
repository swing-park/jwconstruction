/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // 사진은 Cloudflare R2에 두고, Cloudflare Image Transformations로 줄여서 내보낸다.
    // Vercel 이미지 최적화는 Hobby 플랜 한도를 넘으면 402로 깨지므로 쓰지 않는다.
    loader: "custom",
    loaderFile: "./src/lib/image.ts",
    // 무료 변환 한도(월 5,000건)를 아끼려고 크기는 두 단계만 쓴다 (src/lib/image.ts의 WIDTHS)
    deviceSizes: [800, 1920],
    imageSizes: [400],
  },
};

export default nextConfig;
