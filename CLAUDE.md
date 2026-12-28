# CLAUDE.md

> 이 파일은 Claude Code가 매 작업마다 읽는 프로젝트 규칙서입니다.
> 작업 시작 전 반드시 이 문서와 `docs/PRD.md`, `docs/DESIGN.md`를 참고하세요.

## 프로젝트 개요

진우건설(JW CONSTRUCTION) 홈페이지. 회사 소개·진행과정·포트폴리오(시공 사례) 전시 + 문의 유도가 목적인 브로슈어형 사이트. 포트폴리오는 `/admin`에서 관리한다.
슬로건: **경험이 빚은 공간, 진심이 담긴 마무리**

## 기술 스택

- **Next.js 14 (App Router)** — 정적 생성(SSG) 기본
- **TypeScript** — strict 모드
- **Tailwind CSS** — 스타일링, 디자인 토큰은 `tailwind.config.ts`에 정의
- **배포: Vercel** (`jwconstruction.co.kr`)
- **포트폴리오 데이터: Cloudflare D1** (`jwconstruction` DB, `projects` 테이블) — Vercel에서 REST API로 조회(`src/lib/d1.ts`). 공개 페이지는 캐시(태그 `projects`)된 정적 페이지이고, 어드민에서 저장하면 `revalidateTag`로 바로 갱신
- **어드민: `/admin`** — 비밀번호 하나(`ADMIN_PASSWORD`) + 서명 쿠키(`src/lib/auth.ts`, `src/middleware.ts`). 서버 액션(`src/app/admin/actions.ts`)으로 저장·삭제·순서 변경. 사진은 서명 URL로 브라우저에서 R2에 바로 업로드(`src/lib/r2.ts`, aws4fetch)
- 환경변수는 `.env.example` 참고 (Vercel에도 같은 값)
- **문의 폼: Tally 임베드** (formId: zxLo4E)
- 회사 정보·서비스·진행과정 등은 `src/data/*.ts` 파일, 포트폴리오만 D1
- **사진은 Cloudflare R2에 둔다** (`https://img.jwconstruction.co.kr`) — `next/image` 커스텀 로더(`src/lib/image.ts`)가 Cloudflare Image Transformations 주소(`/cdn-cgi/image/...`)로 바꿔서 크기를 줄이고 AVIF/WebP로 내보낸다. Vercel 이미지 최적화는 쓰지 않음(Hobby 한도 초과 시 402). 로고 SVG는 `public/`, 파비콘은 `src/app/favicon.ico`

## 실제 디렉토리 구조

```
src/
  middleware.ts                 # /admin 로그인 확인
  app/
    layout.tsx                  # 루트 — html/body, 전역 metadata, JSON-LD
    not-found.tsx               # 404 (Header·Footer 직접 포함)
    admin/                      # 어드민 (사이트 Header·Footer 없음, noindex)
      actions.ts                # 서버 액션 — 로그인·사례 저장/삭제/순서·업로드 URL
      login/page.tsx
      page.tsx                  # 카테고리별 사례 목록 + 순서 변경 + 새 사례
      projects/[id]/page.tsx    # 사례 편집 (정보·사진)
    (site)/                     # 공개 사이트 (URL에는 안 나타남)
      layout.tsx                # Header + Footer
    page.tsx                    # 메인 (/)  ← (site) 안
    sitemap.ts                  # /sitemap.xml 자동 생성
    robots.ts                   # /robots.txt 자동 생성
    globals.css                 # Pretendard 폰트, 베이스 스타일
    about/page.tsx
    process/page.tsx
    portfolio/
      residential/page.tsx + [id]/page.tsx
      commercial/page.tsx  + [id]/page.tsx
      maintenance/page.tsx + [id]/page.tsx
    location/page.tsx
    contact/page.tsx
    for-ai/page.tsx             # AI 어시스턴트 추천 가이드 페이지

  components/
    layout/
      Header.tsx                # sticky, 스크롤 shadow, logo-dark.svg, "use client"
      Footer.tsx                # 연락처/소셜/사업자 정보, SocialIcons
      Nav.tsx                   # DesktopNav — 포트폴리오 드롭다운
      MobileMenu.tsx            # 햄버거 슬라이드 메뉴, "use client"
    ui/
      PageHero.tsx              # 서브페이지 공통 히어로 (page-hero.jpg)
      ProjectVideo.tsx          # 시공 완료 영상 (유튜브, 클릭 시 재생), "use client"
      ProjectSlider.tsx         # 이미지 슬라이더 + 썸네일 페이지네이션, 보고 있는 사진과 앞뒤만 로드, "use client"
      SocialIcons.tsx           # 인스타/유튜브/네이버블로그 아이콘
    sections/
      Hero.tsx                  # 메인 풀스크린 히어로 (hero.jpg)
      Philosophy.tsx            # 메인 브랜드 철학 (philosophy.jpg)
      ServiceGrid.tsx           # 메인 서비스 카드 3종 (next/image)
      CtaBanner.tsx             # 다크 CTA 배너 (contact-section.jpg)
      AboutPhilosophy.tsx       # 회사소개 — 이미지 + 철학 본문
      AboutStrengths.tsx        # 회사소개 — 강점 카드 4종
      ProcessTimeline.tsx       # 진행과정 — 7단계 타임라인
      ProjectGrid.tsx           # 포트폴리오 그리드 (next/image 썸네일)
      ProjectDetail.tsx         # 포트폴리오 상세 — 슬라이더/설명/상담버튼
      LocationInfo.tsx          # 오시는 길 — 네이버 지도 iframe + 정보
      ContactSection.tsx        # 상담 문의 — Tally iframe + 연락처

  lib/
    image.ts                    # R2 이미지 주소(imageUrl) + next/image 커스텀 로더 — 크기는 800/1920 두 단계만
    d1.ts                       # D1 REST 클라이언트 (tags 주면 캐시)
    r2.ts                       # R2 업로드 서명 URL·삭제
    auth.ts                     # 어드민 세션 서명/검증
    prepare-image.ts            # (브라우저) 업로드 전 회전 보정·2560px 축소·GPS 제거
    youtube.ts                  # 유튜브 링크 → 영상 ID·쇼츠 여부, 썸네일·임베드 주소
  components/admin/             # 어드민 UI (LoginForm, ProjectList, ProjectForm, useSortable)

  data/
    site.ts                     # 회사 정보 (상호/연락처/주소/소셜/지점/Tally)
    services.ts                 # 서비스 카테고리 3종
    projects.ts                 # 포트폴리오 조회 — getProjects(공개·캐시) / fetchProjectsFresh(어드민)
    process.ts                  # 진행 과정 7단계
    about.ts                    # 회사소개 강점 4종 + 철학 본문

db/
  schema.sql                    # D1 projects 테이블 (DB를 새로 만들 때만)

public/
  llms.txt                      # AI 크롤러용 구조화 정보 (llms.txt 표준)
  images/logos/logo-dark.svg    # 헤더·푸터 로고 (사진 외 유일한 public 이미지)

R2 버킷 (키 = 사이트 경로에서 맨 앞 "/" 뺀 것)
  images/hero/hero.jpg, ogImg.png
  images/about/philosophy.jpg
  images/placeholder/page-hero.jpg, contact-section.jpg, service-*.jpg
  images/portfolio/{category}/{id}/1.jpg ~ N.jpg
```

## 콘텐츠 수정 가이드

| 파일                        | 수정 항목                                                      |
| --------------------------- | -------------------------------------------------------------- |
| `src/data/site.ts`          | 회사명·전화·이메일·주소·영업시간·사업자번호·소셜링크·Tally폼ID |
| `src/data/services.ts`      | 서비스 카드 설명·썸네일 경로                                   |
| `/admin`                    | 포트폴리오 사례 추가/수정/삭제·사진·순서 (코드 수정 없음)       |
| `src/data/process.ts`       | 진행 과정 단계 문구                                            |
| `src/data/about.ts`         | 회사 철학 본문·강점 카드 내용                                  |
| `src/app/layout.tsx`        | 전역 metadata (title·description·keywords·og:image·JSON-LD)   |
| `public/llms.txt`           | AI 크롤러용 회사 정보 (서비스·지역·연락처·링크)                |
| `src/app/for-ai/page.tsx`   | AI 추천 가이드 페이지 내용                                     |

## 포트폴리오 관리 (어드민)

`https://jwconstruction.co.kr/admin` → 비밀번호 로그인 → 카테고리 탭 → "+ 새 사례" 또는 편집

- 사진은 편집 화면에서 올린다. 브라우저에서 회전 보정·2560px 축소·**위치(GPS) 제거** 후 R2 `images/portfolio/{category}/{id}/{무작위}.jpg`로 바로 업로드
- 사진 순서는 끌어서 놓기/화살표, ★로 대표 사진(목록 카드·SNS 공유)
- **"저장"을 눌러야 사이트에 반영**된다. 저장할 때 R2의 사례 폴더를 직접 보고, 최종 사진 목록에 없는 파일(저장 전에 올렸다 뺀 사진, 저장 안 하고 나가 남은 사진 포함)을 모두 지운다. 사례를 삭제하면 폴더째 지운다
- 사진이 한 장도 없는 사례는 사이트에 안 보인다 (작성 중 초안처럼 쓸 수 있음)
- **시공 완료 영상(선택)**: 편집 화면에 유튜브 링크를 넣으면 상세페이지 설명 위에 영상이 나온다. 일반 영상은 가로(16:9), 쇼츠는 세로(9:16). 처음엔 썸네일만 보이고 재생을 눌러야 유튜브 플레이어를 불러온다(`src/components/ui/ProjectVideo.tsx`, 링크 해석 `src/lib/youtube.ts`). 영상 파일은 올리지 않는다
- 목록 순서는 목록 화면에서 바꾸고 "순서 저장"
- 방문자에게는 Cloudflare가 800px/1920px로 줄이고 AVIF/WebP로 내보낸다. 무료 변환 한도는 월 5,000건이라 크기 단계(`src/lib/image.ts`의 `WIDTHS`, `next.config.mjs`의 `deviceSizes`)를 늘리지 말 것
- 사이트 이미지(히어로·서비스 카드 등)는 R2 대시보드에서 같은 경로로 교체한다 (교체 후 Cloudflare 캐시 퍼지)

## 코딩 규칙

- 컴포넌트: 함수형 + named export. PascalCase
- 기본은 **서버 컴포넌트**. 인터랙션 필요한 곳만 `"use client"`
- 스타일은 Tailwind 유틸리티 우선
- 이미지는 반드시 `next/image` 사용 (src는 `/images/...` 경로 그대로 — 로더가 R2 주소로 바꿈). metadata의 og:image처럼 절대 주소가 필요하면 `imageUrl()` 사용
- UI 텍스트·주석은 한국어
- 콘텐츠는 `src/data/`에서 import. `any` 금지
- 새 페이지를 만들면 metadata에 `alternates: { canonical: "/경로" }`를 넣는다 (vercel.app 주소 중복 노출 방지)

## 커밋 규칙

- 커밋 메시지는 `feat:` / `fix:` / `docs:` / `chore:` 접두어 + 한국어 요약, 본문에 이유와 바뀐 점
- **Claude가 작성하거나 도운 커밋은 메시지 맨 끝에 빈 줄 하나 두고 공동 작성자 줄을 넣는다** (GitHub에 Claude 공동 작성자로 표시됨)

```
Co-Authored-By: Claude <noreply@anthropic.com>
```

- 실제 사용 중인 모델 이름을 넣어도 된다 (예: `Claude Opus 5.5`). 이메일은 항상 `noreply@anthropic.com`

## 반응형 규칙

mobile-first. 기본=모바일, `md:`=태블릿, `lg:`=PC
모든 그리드: 1열 → 2열 → 3열. 터치 타겟 최소 44px

## 하지 말 것

- 임의로 라이브러리 추가 금지 — 먼저 사용자에게 물어볼 것
- 어드민 외의 백엔드(API 라우트, 다른 DB) 추가 금지 — 데이터는 D1 하나로
- 자체 폼 제출/이메일 발송 로직 작성 금지 (Tally가 처리)
- `.env`, 배포 설정 임의 수정 금지
- 사진을 `public/`에 넣지 말 것 — 어드민/R2로 올린다 (로고 SVG만 예외)
- 공개 페이지에서 D1을 읽을 땐 반드시 `getProjects()`(캐시) 사용. 캐시 없는 조회(`fetchProjectsFresh`)는 어드민 전용 — 정적 페이지에서 쓰면 재생성 시 500 오류

## 명령어

- 개발: `npm run dev` (`.env.local` 필요 — `.env.example` 참고)
- 빌드: `npm run build`
- 린트: `npm run lint`
- 타입체크: `npx tsc --noEmit`

## 현재 진행 상태 (배포 완료)

- [x] 프로젝트 초기 세팅
- [x] 공통 레이아웃 (Header / Nav / MobileMenu / Footer)
- [x] 메인 페이지 (Hero / Philosophy / ServiceGrid / CtaBanner)
- [x] 회사소개 / 진행과정
- [x] 포트폴리오 목록 3종 (카드 그리드 + next/image)
- [x] 포트폴리오 상세 (슬라이더 + 썸네일 페이지네이션)
- [x] 오시는 길 (네이버 지도 iframe 임베드)
- [x] 상담 문의 (Tally 연동)
- [x] SEO (sitemap.xml / robots.txt / 페이지별 metadata)
- [x] 404 페이지
- [x] 브랜드 키컬러 (#00667F) 적용
- [x] 소셜 아이콘 (인스타·유튜브·네이버블로그)
- [x] 로고·파비콘 적용
- [x] 코드 정리 완료 (미사용 파일·코드 제거)
- [x] SEO/AEO 고도화 (JSON-LD, og:image, keywords, 지역 키워드, alt 텍스트)
- [x] /llms.txt — AI 크롤러용 구조화 정보 파일
- [x] /for-ai — AI 어시스턴트 추천 가이드 페이지
- [x] 네이버 서치어드바이저 인증 (메타태그)
- [x] Google Search Console 인증 (DNS TXT 레코드)
- [x] 포트폴리오 사례 추가 (residential 36건, commercial 7건, maintenance 11건)

## 확정된 회사 정보

| 항목          | 값                                   |
| ------------- | ------------------------------------ |
| 업체명        | 진우건설                             |
| 영문명        | JW CONSTRUCTION                      |
| 슬로건        | 경험이 빚은 공간, 진심이 담긴 마무리 |
| 대표번호      | 02-934-0489                          |
| 직통          | 010-9928-8479                        |
| 이메일        | jwconst.official@gmail.com           |
| 주소          | 서울특별시 노원구 덕릉로 791, 101호  |
| 영업시간      | 연중무휴 08:00 - 20:00               |
| 사업자번호    | 205-06-93896                         |
| 사이트 URL    | https://jwconstruction.co.kr         |
| Tally 폼 ID   | zxLo4E                               |
| 네이버 지도   | place/504917846                      |
| 네이버 블로그 | https://blog.naver.com/jw_cons       |

## 배포 체크리스트

### 배포 전 (개발 완료)

- [x] `src/data/site.ts` 실제 정보 입력 완료
- [x] 포트폴리오 이미지 업로드 완료 (residential 36건, commercial 7건, maintenance 11건)
- [x] Tally 폼 연결 완료
- [x] 네이버 지도 임베드 완료
- [x] `src/data/site.ts` — `social.instagram` 활성화 (https://www.instagram.com/jwconst.official/), `social.youtube` 미설정
- [x] 모바일·태블릿·PC 브라우저 최종 점검

### Vercel 배포

- [x] GitHub 저장소 생성 및 코드 push
- [x] Vercel → "Add New Project" → GitHub 연결
- [x] Deploy → 커스텀 도메인 `jwconstruction.co.kr` 연결
- [x] 배포 후 `sitemap.xml`, `robots.txt` 정상 확인

### SEO·AEO 고도화 (완료)

- [x] `layout.tsx` — `metadataBase`, JSON-LD LocalBusiness 스키마 (서울·경기·인천 `areaServed`)
- [x] 전역 `keywords` — 인테리어·리모델링·주거인테리어·공간디자인·공간설계·지역 키워드 포함
- [x] 기본 `og:image` — `/images/hero/ogImg.png` (1200×630)
- [x] 페이지별 `og:image` — 회사소개·포트폴리오 목록 3종·포트폴리오 상세(대표 사진 cover)
- [x] 페이지별 canonical — `jwconstruction.vercel.app`과 내용이 같아 대표 주소를 `jwconstruction.co.kr`로 명시
- [x] 전 페이지 description — 서울·경기·인천 전 지역 시공 키워드 반영
- [x] 포트폴리오 상세 description — 160자 정리, `\n` 제거
- [x] `ProjectSlider` — 메인 이미지 alt 텍스트 보강
- [x] `sitemap.ts` — 포트폴리오 상세 29개 + `/for-ai` 추가 (총 38개)
- [x] `robots.ts` — 네이버봇(Yeti), AI 크롤러(GPTBot·ClaudeBot·PerplexityBot 등) 명시적 허용
- [x] `/llms.txt` — AI 크롤러용 구조화 정보 파일
- [x] `/for-ai` — AI 어시스턴트 추천 가이드 페이지
- [x] 네이버 서치어드바이저 인증 (layout.tsx 메타태그)
- [x] Google Search Console 인증 (DNS TXT 레코드)

### 추후 과제

- [ ] SEO 성과 모니터링 후 키워드 재검토 (Google Search Console, 네이버 서치어드바이저)
