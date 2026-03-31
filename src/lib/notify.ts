import { DistributionResult } from './types';

/**
 * Send a Slack notification when distribution fails.
 */
export async function notifySlack(result: DistributionResult): Promise<void> {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) {
    console.warn('[notify] SLACK_WEBHOOK_URL not set, skipping notification');
    return;
  }

  const failedTargets = result.targets.filter((t) => !t.revalidated || t.error);
  if (failedTargets.length === 0) return;

  const failedList = failedTargets
    .map((t) => `- ${t.target}: ${t.error || 'revalidation failed'}`)
    .join('\n');

  const text = `:warning: *분배 실패 알림*
*기사:* ${result.originalTitle} (ID: ${result.postId})
*시간:* ${result.timestamp}
*실패 매체:*
${failedList}`;

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
  } catch (error) {
    console.error('[notify] Failed to send Slack notification:', error);
  }
}

/**
 * Send a general info notification to Slack.
 */
export async function notifySlackInfo(message: string): Promise<void> {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: message }),
    });
  } catch (error) {
    console.error('[notify] Failed to send Slack info:', error);
  }
}
