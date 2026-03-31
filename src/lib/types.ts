// WordPress post types
export interface WPCategory {
  id: number;
  name: string;
  slug: string;
}

export interface WPTag {
  id: number;
  name: string;
  slug: string;
}

export interface WPPost {
  id: number;
  slug: string;
  status: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  link: string;
  date: string;
  _embedded?: {
    'wp:term'?: Array<Array<{ id: number; name: string; slug: string }>>;
    'wp:featuredmedia'?: Array<{ source_url: string }>;
  };
}

// Distribution types
export interface DistributionRule {
  target: string;
  categorySlug?: string;
  categorySlugs?: string[];
  tagSlugs?: string[];
}

export interface DistributionTarget {
  target: string;
  revalidateUrl: string;
}

export interface RewriteResult {
  title: string;
  excerpt: string;
}

export interface DistributionResult {
  postId: number;
  postSlug: string;
  originalTitle: string;
  targets: TargetResult[];
  timestamp: string;
}

export interface TargetResult {
  target: string;
  rewrite: RewriteResult | null;
  revalidated: boolean;
  error?: string;
}

// Webhook payload from WordPress
export interface WebhookPayload {
  post_id?: number;
  ID?: number;
  id?: number;
  post_status?: string;
  secret?: string;
}

// API request types
export interface DistributeRequest {
  postId?: number;
  postIds?: number[];
}

export interface MigrateRequest {
  page?: number;
  perPage?: number;
  categorySlug?: string;
}

// Storage types
export interface StoredRewrite {
  title: string;
  excerpt: string;
  originalTitle: string;
  postId: number;
  updatedAt: string;
}

// Status/Dashboard types
export interface DistributionLog {
  id: string;
  postId: number;
  postSlug: string;
  originalTitle: string;
  targets: TargetResult[];
  timestamp: string;
  status: 'success' | 'partial' | 'failed';
}

export interface StatusResponse {
  recentLogs: DistributionLog[];
  stats: {
    total: number;
    success: number;
    failed: number;
    byTarget: Record<string, number>;
  };
}
