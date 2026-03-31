'use client';

import { useCallback, useEffect, useState } from 'react';

interface TargetResult {
  target: string;
  rewrite: { title: string; excerpt: string } | null;
  revalidated: boolean;
  error?: string;
}

interface DistributionLog {
  id: string;
  postId: number;
  postSlug: string;
  originalTitle: string;
  targets: TargetResult[];
  timestamp: string;
  status: 'success' | 'partial' | 'failed';
}

interface StatusData {
  recentLogs: DistributionLog[];
  stats: {
    total: number;
    success: number;
    failed: number;
    byTarget: Record<string, number>;
  };
}

const TARGETS = [
  'vsq.news',
  'vsq.net',
  'koreastartup.kr',
  'startuplive.kr',
  'letter4ceo.com',
  'startupnomad.net',
  'sparksquare.net',
  'vsq.studio',
  'startupsquare.net',
];

export default function Dashboard() {
  const [status, setStatus] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [postId, setPostId] = useState('');
  const [distributing, setDistributing] = useState(false);
  const [distributeResult, setDistributeResult] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status');
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch {
      console.error('Failed to fetch status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  async function handleDistribute(e: React.FormEvent) {
    e.preventDefault();
    if (!postId.trim()) return;

    setDistributing(true);
    setDistributeResult(null);

    try {
      const ids = postId
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !isNaN(n));

      const res = await fetch('/api/distribute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ids.length === 1 ? { postId: ids[0] } : { postIds: ids }),
      });

      const data = await res.json();
      setDistributeResult(JSON.stringify(data, null, 2));
      fetchStatus();
    } catch (error) {
      setDistributeResult(`Error: ${error}`);
    } finally {
      setDistributing(false);
      setPostId('');
    }
  }

  const statusColor = (s: string) => {
    if (s === 'success') return 'bg-green-100 text-green-800';
    if (s === 'partial') return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  return (
    <div className="min-h-screen p-6 max-w-7xl mx-auto">
      <header className="mb-8">
        <h1 className="text-2xl font-bold">VS Distributor</h1>
        <p className="text-gray-500 text-sm">벤처스퀘어 자동 분배 엔진 모니터링</p>
      </header>

      {/* Stats */}
      {status && (
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">총 분배</div>
            <div className="text-2xl font-bold">{status.stats.total}</div>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">성공</div>
            <div className="text-2xl font-bold text-green-600">{status.stats.success}</div>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">실패</div>
            <div className="text-2xl font-bold text-red-600">{status.stats.failed}</div>
          </div>
        </div>
      )}

      {/* Target Stats */}
      {status && Object.keys(status.stats.byTarget).length > 0 && (
        <div className="bg-white rounded-lg shadow p-4 mb-8">
          <h2 className="text-lg font-semibold mb-3">매체별 분배 현황</h2>
          <div className="grid grid-cols-3 gap-2">
            {TARGETS.map((target) => (
              <div key={target} className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded">
                <span className="text-sm font-medium">{target}</span>
                <span className="text-sm text-gray-600">{status.stats.byTarget[target] || 0}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manual Distribute Form */}
      <div className="bg-white rounded-lg shadow p-4 mb-8">
        <h2 className="text-lg font-semibold mb-3">수동 분배</h2>
        <form onSubmit={handleDistribute} className="flex gap-3">
          <input
            type="text"
            value={postId}
            onChange={(e) => setPostId(e.target.value)}
            placeholder="Post ID (쉼표로 복수 가능)"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={distributing || !postId.trim()}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {distributing ? '분배 중...' : '분배 실행'}
          </button>
        </form>
        {distributeResult && (
          <pre className="mt-3 p-3 bg-gray-50 rounded text-xs overflow-auto max-h-48">
            {distributeResult}
          </pre>
        )}
      </div>

      {/* Recent Distribution Logs */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="p-4 border-b">
          <h2 className="text-lg font-semibold">최근 분배 이력</h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-gray-400">로딩 중...</div>
        ) : !status || status.recentLogs.length === 0 ? (
          <div className="p-8 text-center text-gray-400">분배 이력이 없습니다</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">시간</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">기사</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">대상 매체</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">상태</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {status.recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                      {new Date(log.timestamp).toLocaleString('ko-KR')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium truncate max-w-xs">{log.originalTitle}</div>
                      <div className="text-gray-400 text-xs">ID: {log.postId}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {log.targets.map((t) => (
                          <span
                            key={t.target}
                            className={`inline-block px-2 py-0.5 rounded text-xs ${
                              t.revalidated
                                ? 'bg-green-50 text-green-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {t.target}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${statusColor(log.status)}`}>
                        {log.status === 'success' ? '성공' : log.status === 'partial' ? '부분 성공' : '실패'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
