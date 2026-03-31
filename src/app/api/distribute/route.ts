import { NextRequest, NextResponse } from 'next/server';
import { fetchPost } from '@/lib/wordpress';
import { distributePost } from '@/lib/distribute';
import { DistributeRequest } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  try {
    const body: DistributeRequest = await request.json();

    // Support both single postId and array of postIds
    const postIds: number[] = [];
    if (body.postId) postIds.push(body.postId);
    if (body.postIds) postIds.push(...body.postIds);

    if (postIds.length === 0) {
      return NextResponse.json(
        { error: 'Missing postId or postIds' },
        { status: 400 }
      );
    }

    console.log(`[distribute] Manual trigger for posts: ${postIds.join(', ')}`);

    const results = [];
    const errors = [];

    for (const postId of postIds) {
      try {
        const post = await fetchPost(postId);
        const result = await distributePost(post);
        results.push(result);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[distribute] Error for post ${postId}:`, message);
        errors.push({ postId, error: message });
      }
    }

    return NextResponse.json({
      message: `Distributed ${results.length}/${postIds.length} posts`,
      results: results.map((r) => ({
        postId: r.postId,
        targets: r.targets.map((t) => ({
          target: t.target,
          revalidated: t.revalidated,
          rewritten: !!t.rewrite,
        })),
      })),
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[distribute] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
