import { IsString, IsEnum } from 'class-validator';

export class UploadFileDto {
  @IsString()
  complaintId!: string;

  @IsEnum(['audio', 'image', 'doc'])
  category!: 'audio' | 'image' | 'doc';
}
