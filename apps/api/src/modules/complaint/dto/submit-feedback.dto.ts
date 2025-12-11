import { IsString, IsNotEmpty, IsEnum, IsOptional, MinLength } from 'class-validator';

export enum SatisfactionSuggestion {
  SATISFIED = 'SATISFIED',
  UNSATISFIED = 'UNSATISFIED',
  UNKNOWN = 'UNKNOWN',
}

export class SubmitFeedbackDto {
  @IsString()
  @IsNotEmpty({ message: '办理经过不能为空' })
  @MinLength(50, { message: '办理经过至少需要50字' })
  handlingProcess!: string;

  @IsString()
  @IsNotEmpty({ message: '处理结论不能为空' })
  conclusion!: string;

  @IsEnum(SatisfactionSuggestion, { message: '满意度建议值无效' })
  @IsOptional()
  satisfactionSuggestion?: SatisfactionSuggestion;
}
