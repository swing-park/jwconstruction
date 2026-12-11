#!/usr/bin/env node
/**
 * 포트폴리오 사진 변환 + 이미지 목록(manifest) 생성 스크립트
 *
 * 원본 사진을 웹용 JPG로 줄여 public/images/portfolio/ 에 넣고,
 * src/data/portfolio-images.json (사례별 사진 목록·크기)을 다시 만든다.
 * Vercel 이미지 최적화를 쓰지 않으므로(next.config.mjs) 사진은 반드시 이 스크립트로 넣는다.
 *
 * 사용법
 *   npm run images -- <원본 폴더>     원본을 변환하고 이미지 목록을 갱신
 *   npm run images                    변환 없이 이미지 목록만 갱신
 *
 * 원본 폴더는 둘 중 하나
 *   1) 사례 폴더 하나:   ~/원본/residential/res-037/
 *   2) 카테고리 상위 폴더: ~/원본/  (안에 residential/res-037/ ... 구조)
 *
 * 사례 폴더 안의 사진은 파일 이름을 자연 정렬한 순서대로 1.jpg, 2.jpg ... 로 저장된다.
 * 변환할 때 사진 방향(EXIF 회전)을 바로잡은 뒤 위치(GPS) 등 메타데이터를 모두 지운다.
 * 원본은 레포에 넣지 말고 따로 보관한다.
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "public/images/portfolio");
const MANIFEST_PATH = path.join(ROOT, "src/data/portfolio-images.json");
const PUBLIC_PREFIX = "/images/portfolio";

const CATEGORIES = ["residential", "commercial", "maintenance"];
const PROJECT_ID = /^(res|com|mnt)-\d+$/;
const INPUT_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".tif", ".tiff"]);

// 상세 슬라이더 최대 폭(896px)의 2배 화면까지 선명하도록 1920px
const FULL = { size: 1920, quality: 80 };
// 목록 카드(3열 약 400px)의 2배 화면 기준
const THUMB = { size: 800, quality: 75 };

const naturalSort = (a, b) => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function isDir(p) {
  try {
    return (await fs.stat(p)).isDirectory();
  } catch {
    return false;
  }
}

/** 원본 폴더에서 변환할 사례 폴더 목록을 찾는다 */
async function findProjects(srcRoot) {
  const base = path.basename(srcRoot);
  const parent = path.basename(path.dirname(srcRoot));
  if (PROJECT_ID.test(base) && CATEGORIES.includes(parent)) {
    return [{ category: parent, id: base, dir: srcRoot }];
  }

  const projects = [];
  for (const category of CATEGORIES) {
    const catDir = path.join(srcRoot, category);
    if (!(await isDir(catDir))) continue;
    for (const id of (await fs.readdir(catDir)).sort(naturalSort)) {
      const dir = path.join(catDir, id);
      if (PROJECT_ID.test(id) && (await isDir(dir))) projects.push({ category, id, dir });
    }
  }
  return projects;
}

function encode(input, { size, quality }) {
  return sharp(input, { failOn: "none" })
    .rotate() // EXIF 방향대로 바로 세운다 (메타데이터는 출력에 남기지 않음)
    .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality, mozjpeg: true });
}

/** 동시에 limit개씩 실행 */
async function runPool(items, limit, worker) {
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await worker(item);
    }
  });
  await Promise.all(runners);
}

async function convertProject({ category, id, dir }) {
  const files = (await fs.readdir(dir))
    .filter((f) => !f.startsWith("."))
    .sort(naturalSort);
  const unsupported = files.filter((f) => !INPUT_EXT.has(path.extname(f).toLowerCase()));
  const photos = files.filter((f) => INPUT_EXT.has(path.extname(f).toLowerCase()));
  if (unsupported.length > 0) {
    console.warn(`  ! ${id}: 변환하지 않은 파일 ${unsupported.join(", ")} (HEIC는 JPG로 바꿔서 넣어 주세요)`);
  }
  if (photos.length === 0) {
    console.warn(`  ! ${id}: 사진이 없어 건너뜀`);
    return 0;
  }

  // 기존 결과물을 지우고 새로 만든다 (사진을 빼거나 순서를 바꿔도 그대로 반영)
  const outDir = path.join(OUT_DIR, category, id);
  await fs.rm(outDir, { recursive: true, force: true });
  await fs.mkdir(path.join(outDir, "thumb"), { recursive: true });

  const jobs = photos.map((file, i) => ({ input: path.join(dir, file), n: i + 1 }));
  await runPool(jobs, Math.max(2, Math.floor(os.cpus().length / 2)), async ({ input, n }) => {
    await encode(input, FULL).toFile(path.join(outDir, `${n}.jpg`));
    await encode(input, THUMB).toFile(path.join(outDir, "thumb", `${n}.jpg`));
  });
  console.log(`  ✓ ${category}/${id}: ${photos.length}장`);
  return photos.length;
}

/** public/images/portfolio 를 훑어 이미지 목록 JSON을 만든다 */
async function buildManifest() {
  const manifest = {};
  const problems = [];
  let totalBytes = 0;

  for (const category of CATEGORIES) {
    const catDir = path.join(OUT_DIR, category);
    if (!(await isDir(catDir))) continue;
    for (const id of (await fs.readdir(catDir)).sort(naturalSort)) {
      const dir = path.join(catDir, id);
      if (!PROJECT_ID.test(id) || !(await isDir(dir))) continue;

      const entries = await fs.readdir(dir);
      const others = entries.filter((f) => f !== "thumb" && !/^\d+\.jpg$/.test(f) && !f.startsWith("."));
      if (others.length > 0) problems.push(`${id}: 규칙에 맞지 않는 파일 ${others.join(", ")}`);

      const numbers = entries
        .filter((f) => /^\d+\.jpg$/.test(f))
        .map((f) => Number.parseInt(f, 10))
        .sort((a, b) => a - b);
      numbers.forEach((n, i) => {
        if (n !== i + 1) problems.push(`${id}: 사진 번호가 이어지지 않음 (${i + 1}.jpg 없음)`);
      });

      const images = [];
      for (const n of numbers) {
        const full = path.join(dir, `${n}.jpg`);
        const thumb = path.join(dir, "thumb", `${n}.jpg`);
        if (!(await exists(thumb))) problems.push(`${id}: thumb/${n}.jpg 없음`);
        const { width, height } = await sharp(full).metadata();
        const { size } = await fs.stat(full);
        totalBytes += size;
        if (size > 1024 * 1024) problems.push(`${id}: ${n}.jpg 가 ${(size / 1048576).toFixed(1)}MB — 변환하지 않은 원본일 수 있음`);
        images.push({
          src: `${PUBLIC_PREFIX}/${category}/${id}/${n}.jpg`,
          thumb: `${PUBLIC_PREFIX}/${category}/${id}/thumb/${n}.jpg`,
          width,
          height,
        });
      }
      if (images.length > 0) manifest[id] = images;
    }
  }

  // 사례마다 한 블록, 사진마다 한 줄로 저장해 diff를 읽기 쉽게 한다
  const ids = Object.keys(manifest).sort(naturalSort);
  const body = ids
    .map((id) => `  ${JSON.stringify(id)}: [\n${manifest[id].map((img) => `    ${JSON.stringify(img)}`).join(",\n")}\n  ]`)
    .join(",\n");
  await fs.writeFile(MANIFEST_PATH, `{\n${body}\n}\n`);

  const count = ids.reduce((sum, id) => sum + manifest[id].length, 0);
  console.log(`이미지 목록 갱신: 사례 ${ids.length}건, 사진 ${count}장, 본 이미지 합계 ${(totalBytes / 1048576).toFixed(0)}MB`);
  console.log(`→ ${path.relative(ROOT, MANIFEST_PATH)}`);
  if (problems.length > 0) {
    console.warn(`\n확인이 필요한 항목 ${problems.length}개:`);
    for (const p of problems) console.warn(`  - ${p}`);
    process.exitCode = 1;
  }
}

async function main() {
  const srcArg = process.argv[2];
  if (srcArg) {
    const srcRoot = path.resolve(srcArg);
    if (!(await isDir(srcRoot))) {
      console.error(`원본 폴더가 없습니다: ${srcRoot}`);
      process.exit(1);
    }
    const rel = path.relative(OUT_DIR, srcRoot);
    if (!rel.startsWith("..") && !path.isAbsolute(rel)) {
      console.error("원본 폴더가 public/images/portfolio 안에 있으면 변환 중에 지워집니다. 레포 밖에 두고 실행해 주세요.");
      process.exit(1);
    }
    const projects = await findProjects(srcRoot);
    if (projects.length === 0) {
      console.error("변환할 사례 폴더를 찾지 못했습니다. <원본>/residential/res-037/ 같은 구조인지 확인해 주세요.");
      process.exit(1);
    }
    console.log(`사례 ${projects.length}건 변환 시작`);
    for (const project of projects) await convertProject(project);
  }
  await buildManifest();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
