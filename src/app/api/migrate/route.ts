import { NextRequest, NextResponse } from 'next/server';
import { fetchPosts } from '@/lib/wordpress';
import { distributePost } from '@/lib/distribute';
import { notifySlackInfo } from '@/lib/notify';
import { MigrateRequest } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  try {
    const body: MigrateRequest = await request.json();
    const { page: startPage = 1, perPage = 20, categorySlug } = body;

    console.log(`[migrate] Starting bulk migration from page ${startPage}, perPage=${perPage}`);

    // Fetch first page to get total pages
    const firstResult = await fetchPosts({ page: startPage, perPage, categorySlug });
    const totalPages = firstResult.totalPages;

    let totalProcessed = 0;
    let totalErrors = 0;

    // Process first page
    for (const post of firstResult.posts) {
      try {
        await distributePost(post);
        totalProcessed++;
      } catch (error) {
        console.error(`[migrate] Error for post ${post.id}:`, error);
        totalErrors++;
      }
    }

    // Process remaining pages
    for (let page = startPage + 1; page <= totalPages; page++) {
      try {
        const { posts } = await fetchPosts({ page, perPage, categorySlug });

        for (const post of posts) {
          try {
            await distributePost(post);
            totalProcessed++;
          } catch (error) {
            console.error(`[migrate] Error for post ${post.id}:`, error);
            totalErrors++;
          }
        }

        console.log(`[migrate] Page ${page}/${totalPages} done. Processed: ${totalProcessed}`);
      } catch (error) {
        console.error(`[migrate] Error fetching page ${page}:`, error);
        totalErrors++;
      }
    }

    const summary = `Migration complete: ${totalProcessed} processed, ${totalErrors} errors, ${totalPages} pages`;
    console.log(`[migrate] ${summary}`);

    await notifySlackInfo(`:white_check_mark: *마이그레이션 완료*\n${summary}`);

    return NextResponse.json({
      message: summary,
      totalProcessed,
      totalErrors,
      totalPages,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[migrate] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
