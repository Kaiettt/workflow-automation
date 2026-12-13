import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class RenameWorkflowDto {
  @ApiProperty({ description: 'The new workflow name', maxLength: 255 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({
    message: 'Workflow name must be between 1 and 255 characters.',
  })
  @MaxLength(255, {
    message: 'Workflow name must be between 1 and 255 characters.',
  })
  name!: string;
}

export class CreateWorkflowDto {
  @ApiProperty({ description: 'The name of the workflow' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'The ID of the owner user', required: false })
  @IsString()
  @IsOptional()
  ownerId?: string;
}
