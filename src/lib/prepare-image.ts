/**
 * 브라우저에서 사진을 업로드용 JPG로 바꾼다 (어드민 전용, 클라이언트에서 실행)
 * - 사진 방향(EXIF 회전)을 바로 세운다
 * - 긴 변 2560px로 줄인다 (원본 4000px+ 사진의 용량을 크게 줄임)
 * - 캔버스로 다시 그리므로 위치(GPS) 등 메타데이터가 모두 빠진다
 */
const MAX_SIZE = 2560;
const QUALITY = 0.85;

export async function prepareImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(
      `${file.name}: 이 브라우저에서 열 수 없는 사진이에요. HEIC라면 JPG로 바꾸거나 Safari에서 올려 주세요.`,
    );
  }
  const scale = Math.min(1, MAX_SIZE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("사진을 변환할 수 없습니다.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(`${file.name}: 변환에 실패했습니다.`))),
      "image/jpeg",
      QUALITY,
    );
  });
}
