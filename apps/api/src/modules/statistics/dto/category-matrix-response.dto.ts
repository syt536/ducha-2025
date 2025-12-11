export class CategoryMatrixTotalsDto {
  byOrganization: number[] = []; // 各单位的合计数
  byCategory: number[] = []; // 各类别的合计数
  grand: number = 0; // 总投诉数
}

export class CategoryMatrixResponseDto {
  organizations: string[] = []; // 单位名称数组
  categories: string[] = []; // 投诉类别数组（7 个类别）
  matrix: number[][] = []; // 二维矩阵，行为单位，列为类别
  totals: CategoryMatrixTotalsDto = new CategoryMatrixTotalsDto(); // 合计信息
}
