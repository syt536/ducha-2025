export interface RecommendationResult {
    recommendedOrgId: string | null;
    matchedKeyword: string | null;
    confidence: number;
}
export interface DispatchRecommendationRule {
    keyword: string;
    orgCode: string;
}
