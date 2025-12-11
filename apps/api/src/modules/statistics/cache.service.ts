import { Injectable } from '@nestjs/common';

interface CacheEntry {
  value: any;
  expiresAt: number;
}

@Injectable()
export class CacheService {
  private cache = new Map<string, CacheEntry>();
  private readonly TTL = 5 * 60 * 1000; // 5 minutes in milliseconds

  getCachedStatistics(key: string): any | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    // Check if entry has expired
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.value;
  }

  setCachedStatistics(key: string, value: any): void {
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + this.TTL,
    });
  }

  invalidateCache(pattern?: string): void {
    if (!pattern) {
      this.cache.clear();
      return;
    }

    // Invalidate cache entries matching pattern
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
      }
    }
  }

  generateCacheKey(metrics: string, orgId?: string, category?: string, dateRange?: string): string {
    return `statistics:${metrics}:${orgId || 'global'}:${category || 'all'}:${dateRange || 'default'}`;
  }
}
