import { DistributionRule, DistributionTarget, WPPost } from './types';

const DISTRIBUTION_RULES: DistributionRule[] = [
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

const REVALIDATE_URLS: Record<string, string | undefined> = {
  'vsq.net': process.env.REVALIDATE_VSQ_NET,
  'vsq.news': process.env.REVALIDATE_VSQ_NEWS,
  'koreastartup.kr': process.env.REVALIDATE_KOREASTARTUP,
  'startuplive.kr': process.env.REVALIDATE_STARTUPLIVE,
  'letter4ceo.com': process.env.REVALIDATE_LETTER4CEO,
  'startupnomad.net': process.env.REVALIDATE_STARTUPNOMAD,
  'sparksquare.net': process.env.REVALIDATE_SPARKSQUARE,
  'vsq.studio': process.env.REVALIDATE_VSQ_STUDIO,
  'startupsquare.net': process.env.REVALIDATE_STARTUPSQUARE,
};

/**
 * Extract category and tag slugs from a WP post with _embedded data.
 */
function extractTerms(post: WPPost): { categorySlugs: string[]; tagSlugs: string[] } {
  const terms = post._embedded?.['wp:term'] ?? [];
  // WordPress _embed returns terms grouped: [categories, tags, ...]
  const categories = terms[0] ?? [];
  const tags = terms[1] ?? [];

  return {
    categorySlugs: categories.map((c) => c.slug.toLowerCase()),
    tagSlugs: tags.map((t) => t.slug.toLowerCase()),
  };
}

/**
 * Determine which targets a post should be distributed to.
 * A single post can match multiple targets.
 * If no rules match, defaults to vsq.news.
 */
export function resolveTargets(post: WPPost): DistributionTarget[] {
  const { categorySlugs, tagSlugs } = extractTerms(post);
  const matched: DistributionTarget[] = [];

  for (const rule of DISTRIBUTION_RULES) {
    let isMatch = false;

    // Single category match
    if (rule.categorySlug && categorySlugs.includes(rule.categorySlug)) {
      isMatch = true;
    }

    // Multiple category match (any)
    if (rule.categorySlugs && rule.categorySlugs.some((s) => categorySlugs.includes(s))) {
      isMatch = true;
    }

    // Tag match (any)
    if (rule.tagSlugs && rule.tagSlugs.some((s) => tagSlugs.includes(s.toLowerCase()))) {
      isMatch = true;
    }

    if (isMatch) {
      const revalidateUrl = REVALIDATE_URLS[rule.target];
      if (revalidateUrl) {
        matched.push({ target: rule.target, revalidateUrl });
      }
    }
  }

  // Default to vsq.news if no match
  if (matched.length === 0) {
    const defaultUrl = REVALIDATE_URLS['vsq.news'];
    if (defaultUrl) {
      matched.push({ target: 'vsq.news', revalidateUrl: defaultUrl });
    }
  }

  return matched;
}
