import { RewriteResult } from './types';

/**
 * Trigger ISR revalidation on a target site.
 * Sends the rewrite data along with the request so the target site
 * can cache it locally.
 */
export async function triggerRevalidation(
  revalidateUrl: string,
  postSlug: string,
  postId: number,
  rewrite: RewriteResult | null
): Promise<boolean> {
  try {
    const body = JSON.stringify({
      slug: postSlug,
      postId,
      rewrite,
    });

    const res = await fetch(revalidateUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });

    if (!res.ok) {
      console.error(
        `[revalidate] Failed for ${revalidateUrl}: ${res.status} ${res.statusText}`
      );
      return false;
    }

    console.log(`[revalidate] Success: ${revalidateUrl} (post: ${postSlug})`);
    return true;
  } catch (error) {
    console.error(`[revalidate] Error for ${revalidateUrl}:`, error);
    return false;
  }
}
