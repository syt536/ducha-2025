export interface RecommendationResult {
  recommendedOrgId: string | null;
  matchedKeyword: string | null;
  confidence: number; // 0-100, 未来ML模型使用
}

export interface DispatchRecommendationRule {
  keyword: string;
  orgCode: string;
}
