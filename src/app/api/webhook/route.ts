import { NextRequest, NextResponse } from 'next/server';
import { fetchPost } from '@/lib/wordpress';
import { distributePost } from '@/lib/distribute';
import { WebhookPayload } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const payload: WebhookPayload = await request.json();

    // Webhook secret verification
    const secret = payload.secret || request.headers.get('x-webhook-secret');
    if (process.env.WP_WEBHOOK_SECRET && secret !== process.env.WP_WEBHOOK_SECRET) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Extract post ID from various possible payload formats
    const postId = payload.post_id || payload.ID || payload.id;
    if (!postId) {
      return NextResponse.json({ error: 'Missing post ID' }, { status: 400 });
    }

    // Only process published posts
    if (payload.post_status && payload.post_status !== 'publish') {
      return NextResponse.json({ message: 'Skipped: not a published post' });
    }

    console.log(`[webhook] Received post_publish for post ${postId}`);

    // Fetch full post data with embedded terms
    const post = await fetchPost(postId);

    if (post.status !== 'publish') {
      return NextResponse.json({ message: 'Skipped: post not published' });
    }

    // Run distribution pipeline
    const result = await distributePost(post);

    return NextResponse.json({
      message: 'Distribution complete',
      postId,
      targets: result.targets.map((t) => ({
        target: t.target,
        revalidated: t.revalidated,
        rewritten: !!t.rewrite,
        error: t.error,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[webhook] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
