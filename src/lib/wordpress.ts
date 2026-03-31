import { WPPost } from './types';

const WP_API_URL = process.env.WP_API_URL || 'https://venturesquare.net/wp-json/wp/v2';

/**
 * Fetch a single post by ID with embedded terms and featured media.
 */
export async function fetchPost(postId: number): Promise<WPPost> {
  const url = `${WP_API_URL}/posts/${postId}?_embed`;
  const res = await fetch(url, { cache: 'no-store' });

  if (!res.ok) {
    throw new Error(`Failed to fetch post ${postId}: ${res.status} ${res.statusText}`);
  }

  return res.json();
}

/**
 * Fetch posts with pagination. Used for bulk migration.
 */
export async function fetchPosts(options: {
  page?: number;
  perPage?: number;
  categorySlug?: string;
}): Promise<{ posts: WPPost[]; totalPages: number }> {
  const { page = 1, perPage = 20, categorySlug } = options;

  const params = new URLSearchParams({
    _embed: '1',
    page: String(page),
    per_page: String(perPage),
    orderby: 'date',
    order: 'desc',
  });

  if (categorySlug) {
    // Resolve category slug to ID first
    const catRes = await fetch(`${WP_API_URL}/categories?slug=${encodeURIComponent(categorySlug)}`, {
      cache: 'no-store',
    });
    if (catRes.ok) {
      const cats = await catRes.json();
      if (cats.length > 0) {
        params.set('categories', String(cats[0].id));
      }
    }
  }

  const url = `${WP_API_URL}/posts?${params.toString()}`;
  const res = await fetch(url, { cache: 'no-store' });

  if (!res.ok) {
    throw new Error(`Failed to fetch posts page ${page}: ${res.status} ${res.statusText}`);
  }

  const totalPages = parseInt(res.headers.get('X-WP-TotalPages') || '1', 10);
  const posts: WPPost[] = await res.json();

  return { posts, totalPages };
}

/**
 * Strip HTML tags from string (for excerpt cleanup).
 */
export function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '').trim();
}
