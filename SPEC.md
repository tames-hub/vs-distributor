# VS Distributor - 자동 분배 엔진

## 개요
벤처스퀘어 WordPress에서 기사 발행 시, Webhook으로 수신하여 카테고리/태그 분석 → AI 리라이트 → 9개 매체에 ISR 트리거하는 Vercel Serverless Function.

## 기술 스택
- Next.js 14 (App Router) - API Routes만 사용
- Vercel Serverless Functions
- TypeScript
- OpenAI API (AI 리라이트)

## 환경변수
```
WP_API_URL=https://venturesquare.net/wp-json/wp/v2
WP_WEBHOOK_SECRET=your-webhook-secret
OPENAI_API_KEY=sk-xxx
# 각 매체별 revalidation URL + secret
REVALIDATE_VSQ_NET=https://vsq.net/api/revalidate?secret=xxx
REVALIDATE_VSQ_NEWS=https://vsq.news/api/revalidate?secret=xxx
REVALIDATE_KOREASTARTUP=https://koreastartup.kr/api/revalidate?secret=xxx
REVALIDATE_STARTUPLIVE=https://startuplive.kr/api/revalidate?secret=xxx
REVALIDATE_LETTER4CEO=https://letter4ceo.com/api/revalidate?secret=xxx
REVALIDATE_STARTUPNOMAD=https://startupnomad.net/api/revalidate?secret=xxx
REVALIDATE_SPARKSQUARE=https://sparksquare.net/api/revalidate?secret=xxx
REVALIDATE_VSQ_STUDIO=https://vsq.studio/api/revalidate?secret=xxx
REVALIDATE_STARTUPSQUARE=https://startupsquare.net/api/revalidate?secret=xxx
# 모니터링
SLACK_WEBHOOK_URL=https://hooks.slack.com/xxx
```

## API Routes

### 1. POST `/api/webhook`
WordPress post_publish webhook 수신

**처리 흐름:**
1. Webhook 인증 (secret 검증)
2. 기사 데이터 파싱 (post ID, 카테고리, 태그)
3. WordPress API로 전체 기사 정보 fetch (_embed)
4. 분배 규칙 엔진으로 대상 매체 결정
5. 각 대상 매체에 AI 리라이트 실행
6. 각 대상 매체 ISR revalidation 트리거
7. 결과 로깅 + 실패 시 Slack 알림

### 2. POST `/api/distribute`
수동 분배 트리거 (관리자용)
- `{ postId: number }` 또는 `{ postIds: number[] }`
- 기존 기사 마이그레이션에 사용

### 3. POST `/api/migrate`
전체 기사 마이그레이션 (벌크)
- WordPress API로 전체 기사 페이지네이션 조회
- 각 기사를 분배 엔진에 넣어 처리
- 진행상황 로깅

### 4. GET `/api/status`
분배 현황 대시보드 데이터
- 최근 분배 이력
- 매체별 기사 수
- 에러 로그

### 5. GET `/` 
간단한 모니터링 대시보드 UI
- 최근 분배 이력 테이블
- 매체별 상태
- 수동 분배 폼

## 분배 규칙 엔진

```typescript
const DISTRIBUTION_RULES = [
  { target: 'vsq.news', categorySlug: 'news-trends' },
  { target: 'koreastartup.kr', categorySlug: 'interview-news' },
  { target: 'startuplive.kr', categorySlug: 'events-2' },
  { target: 'letter4ceo.com', categorySlug: 'guide' },
  { target: 'vsq.studio', categorySlug: 'special-post' },
  { target: 'startupsquare.net', categorySlugs: ['startup', 'recruiting'] },
  { target: 'vsq.net', tagSlugs: ['투자', 'vc', '시리즈', '엑시트', 'ipo'] },
  { target: 'startupnomad.net', tagSlugs: ['글로벌', '해외', '북미', '동남아', '유럽'] },
  { target: 'sparksquare.net', tagSlugs: ['ai', '딥테크', 'saas', '블록체인', '핀테크'] },
];

// 매칭 없으면 기본 → vsq.news
```

하나의 기사가 복수 매체에 동시 분배 가능 (예: AI 스타트업 인터뷰 → sparksquare.net + koreastartup.kr)

## AI 리라이트 모듈

각 매체에 배포될 때 제목과 도입부(1~2문장)를 매체 톤에 맞게 변환.

### 톤 가이드
```typescript
const TONE_GUIDES: Record<string, string> = {
  'vsq.news': '속보체. 간결하고 팩트 중심. 예: "[000] 시리즈A 100억 투자 유치"',
  'vsq.net': '투자/VC 전문. 금액/투자자 중심. 예: "[000], 시리즈A 100억 유치…리드투자자는 OOO"',
  'koreastartup.kr': '분석적. 스타트업 스토리 강조. 예: "[000]이 걸어온 길, 창업 3년 만에 시리즈A"',
  'sparksquare.net': '기술 중심. 기술적 핵심 부각. 예: "비전 AI 기반 [000], 시리즈A에서 100억 확보"',
  'startupnomad.net': '글로벌 관점 부각. 예: "글로벌 진출 앞둔 [000], 시리즈A 투자 유치"',
  'letter4ceo.com': '인사이트/교훈 중심. 예: "CEO가 주목할 투자 사례: [000]의 시리즈A"',
  'startuplive.kr': '이벤트/현장 중심. 예: "[이벤트명]에서 만난 [000], 시리즈A 발표"',
  'vsq.studio': '브랜디드 톤. 프리미엄 느낌',
  'startupsquare.net': '사람 중심. 채용/팀 스토리. 예: "[000] 팀이 만드는 미래"',
};
```

### OpenAI API 호출
```typescript
const prompt = `당신은 ${siteName}의 편집자입니다.
톤 가이드: ${toneGuide}

원본 제목: ${originalTitle}
원본 도입부: ${originalExcerpt}

위 내용을 ${siteName}의 톤에 맞게 리라이트해주세요.
- 제목: 1줄
- 도입부: 1~2문장
- 핵심 팩트는 유지하되, 표현만 변경
- JSON으로 응답: { "title": "...", "excerpt": "..." }`;
```

## 리라이트 데이터 저장
리라이트된 제목/도입부는 Vercel KV (또는 JSON 파일)에 저장.
각 매체 프론트엔드가 기사 로드 시 리라이트 데이터가 있으면 사용, 없으면 원본 사용.

→ 실제로는 더 단순하게: 리라이트 결과를 각 매체의 revalidation 요청에 포함시켜, 
  매체 프론트엔드의 `/api/revalidate`가 리라이트 데이터를 로컬에 캐시하는 구조.

**간단한 구현:** Vercel KV에 `{domain}:{postSlug}` 키로 저장.
매체 프론트엔드에서 기사 렌더 시 KV 조회 → 있으면 리라이트 제목/도입부 사용.

## 파일 구조
```
src/
  app/
    layout.tsx
    page.tsx              # 모니터링 대시보드
    api/
      webhook/route.ts    # WordPress webhook 수신
      distribute/route.ts # 수동 분배
      migrate/route.ts    # 벌크 마이그레이션
      status/route.ts     # 상태 API
  lib/
    rules.ts              # 분배 규칙 엔진
    rewrite.ts            # AI 리라이트 모듈
    wordpress.ts          # WP API 클라이언트
    revalidate.ts         # ISR 트리거
    notify.ts             # Slack 알림
    storage.ts            # KV 저장 (리라이트 데이터)
    types.ts
```

## koreastartup.co.kr 리다이렉트
별도 Vercel 프로젝트로 koreastartup.co.kr → koreastartup.kr 301 리다이렉트만 처리.
next.config.js의 redirects로 처리.

## 모니터링
- 분배 성공/실패 로그 (Vercel Logs)
- Slack 알림 (분배 실패 시)
- 대시보드 UI (최근 분배 이력)
