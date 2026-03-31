import { DistributionLog, DistributionResult, TargetResult, WPPost } from './types';
import { resolveTargets } from './rules';
import { rewriteForTarget } from './rewrite';
import { triggerRevalidation } from './revalidate';
import { storeRewrite } from './storage';
import { addLog } from './storage';
import { notifySlack } from './notify';
import { stripHtml } from './wordpress';

/**
 * Core distribution pipeline for a single post.
 * 1. Resolve target sites via rules engine
 * 2. AI rewrite for each target
 * 3. Trigger ISR revalidation
 * 4. Store rewrite data
 * 5. Log results and notify on failure
 */
export async function distributePost(post: WPPost): Promise<DistributionResult> {
  const originalTitle = stripHtml(post.title.rendered);
  const originalExcerpt = stripHtml(post.excerpt.rendered);
  const targets = resolveTargets(post);

  console.log(
    `[distribute] Post ${post.id} "${originalTitle}" → ${targets.map((t) => t.target).join(', ')}`
  );

  const targetResults: TargetResult[] = await Promise.all(
    targets.map(async (target): Promise<TargetResult> => {
      try {
        // AI rewrite
        const rewrite = await rewriteForTarget(target.target, originalTitle, originalExcerpt);

        // Store rewrite data
        if (rewrite) {
          storeRewrite(target.target, post.slug, {
            title: rewrite.title,
            excerpt: rewrite.excerpt,
            originalTitle,
            postId: post.id,
            updatedAt: new Date().toISOString(),
          });
        }

        // Trigger ISR revalidation
        const revalidated = await triggerRevalidation(
          target.revalidateUrl,
          post.slug,
          post.id,
          rewrite
        );

        return { target: target.target, rewrite, revalidated };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[distribute] Error for ${target.target}:`, message);
        return { target: target.target, rewrite: null, revalidated: false, error: message };
      }
    })
  );

  const result: DistributionResult = {
    postId: post.id,
    postSlug: post.slug,
    originalTitle,
    targets: targetResults,
    timestamp: new Date().toISOString(),
  };

  // Determine overall status
  const allSuccess = targetResults.every((t) => t.revalidated);
  const allFailed = targetResults.every((t) => !t.revalidated);
  const status = allSuccess ? 'success' : allFailed ? 'failed' : 'partial';

  // Log
  const log: DistributionLog = {
    id: `${post.id}-${Date.now()}`,
    postId: post.id,
    postSlug: post.slug,
    originalTitle,
    targets: targetResults,
    timestamp: result.timestamp,
    status,
  };
  addLog(log);

  // Notify on failure
  if (status !== 'success') {
    await notifySlack(result);
  }

  return result;
}
