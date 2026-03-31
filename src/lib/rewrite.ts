import OpenAI from 'openai';
import { RewriteResult } from './types';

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

let openaiClient: OpenAI | null = null;

function getOpenAI(): OpenAI {
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
}

/**
 * Rewrite title and excerpt for a specific target site using OpenAI.
 * Returns null if OPENAI_API_KEY is not set (graceful degradation).
 */
export async function rewriteForTarget(
  targetSite: string,
  originalTitle: string,
  originalExcerpt: string
): Promise<RewriteResult | null> {
  if (!process.env.OPENAI_API_KEY) {
    console.warn('[rewrite] OPENAI_API_KEY not set, skipping rewrite');
    return null;
  }

  const toneGuide = TONE_GUIDES[targetSite];
  if (!toneGuide) {
    console.warn(`[rewrite] No tone guide for ${targetSite}, skipping rewrite`);
    return null;
  }

  const prompt = `당신은 ${targetSite}의 편집자입니다.
톤 가이드: ${toneGuide}

원본 제목: ${originalTitle}
원본 도입부: ${originalExcerpt}

위 내용을 ${targetSite}의 톤에 맞게 리라이트해주세요.
- 제목: 1줄
- 도입부: 1~2문장
- 핵심 팩트는 유지하되, 표현만 변경
- JSON으로 응답: { "title": "...", "excerpt": "..." }`;

  try {
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 500,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('Empty response from OpenAI');
    }

    const parsed = JSON.parse(content) as RewriteResult;
    if (!parsed.title || !parsed.excerpt) {
      throw new Error('Invalid rewrite response structure');
    }

    return parsed;
  } catch (error) {
    console.error(`[rewrite] Failed for ${targetSite}:`, error);
    return null;
  }
}
