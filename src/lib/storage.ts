import { DistributionLog, StatusResponse, StoredRewrite } from './types';

/**
 * In-memory storage for distribution logs and rewrite data.
 * In production, replace with Vercel KV or a database.
 *
 * Vercel KV key format for rewrites: `{domain}:{postSlug}`
 * Example: `sparksquare.net:ai-startup-funding`
 */

const rewriteStore = new Map<string, StoredRewrite>();
const distributionLogs: DistributionLog[] = [];

const MAX_LOGS = 200;

// --- Rewrite Storage ---

export function storeRewrite(
  domain: string,
  postSlug: string,
  data: StoredRewrite
): void {
  const key = `${domain}:${postSlug}`;
  rewriteStore.set(key, data);
}

export function getRewrite(domain: string, postSlug: string): StoredRewrite | null {
  const key = `${domain}:${postSlug}`;
  return rewriteStore.get(key) ?? null;
}

// --- Distribution Logs ---

export function addLog(log: DistributionLog): void {
  distributionLogs.unshift(log);
  // Keep only the most recent logs
  if (distributionLogs.length > MAX_LOGS) {
    distributionLogs.length = MAX_LOGS;
  }
}

export function getRecentLogs(limit = 50): DistributionLog[] {
  return distributionLogs.slice(0, limit);
}

export function getStatus(): StatusResponse {
  const logs = getRecentLogs(100);

  const stats = {
    total: logs.length,
    success: logs.filter((l) => l.status === 'success').length,
    failed: logs.filter((l) => l.status === 'failed').length,
    byTarget: {} as Record<string, number>,
  };

  for (const log of logs) {
    for (const target of log.targets) {
      stats.byTarget[target.target] = (stats.byTarget[target.target] || 0) + 1;
    }
  }

  return { recentLogs: logs, stats };
}
