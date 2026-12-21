import { Injectable } from '@nestjs/common';
import { WorkflowVersionRepository } from '../../domain/repositories/workflow-version.repository';
import { WorkflowVersion } from '../../domain/entities/workflow-version.entity';
import { PrismaService } from '@app/database/prisma/prisma.service';
import { WorkflowVersionMapper } from './mappers/workflow-version.mapper';
import { Prisma } from '@prisma/client';
import { WorkflowVersionConflictError } from '../../domain/repositories/workflow-version-conflict.error';

@Injectable()
export class PrismaWorkflowVersionRepository implements WorkflowVersionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<WorkflowVersion | null> {
    const record = await this.prisma.workflowVersion.findUnique({
      where: { id },
    });
    if (!record) return null;
    return WorkflowVersionMapper.toDomain(record);
  }

  async findByWorkflowId(workflowId: string): Promise<WorkflowVersion[]> {
    const records = await this.prisma.workflowVersion.findMany({
      where: { workflowId },
      orderBy: { versionNumber: 'desc' },
    });
    return records.map((record) => WorkflowVersionMapper.toDomain(record));
  }

  async findLatestByWorkflowId(
    workflowId: string,
  ): Promise<WorkflowVersion | null> {
    const record = await this.prisma.workflowVersion.findFirst({
      where: { workflowId },
      orderBy: { versionNumber: 'desc' },
    });
    if (!record) return null;
    return WorkflowVersionMapper.toDomain(record);
  }

  async saveAsCurrent(version: WorkflowVersion): Promise<void> {
    try {
      await this.prisma.$transaction([
        this.prisma.workflowVersion.create({
          data: {
            id: version.id,
            workflowId: version.workflowId,
            versionNumber: version.versionNumber,
            definition: version.definition as Prisma.InputJsonValue,
            publishedById: version.publishedById,
            publishedAt: version.publishedAt,
          },
        }),
        this.prisma.workflow.update({
          where: { id: version.workflowId },
          data: { currentVersionId: version.id },
        }),
      ]);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = error.meta?.target;
        if (
          Array.isArray(target) &&
          target.length === 2 &&
          target.includes('workflow_id') &&
          target.includes('version_number')
        ) {
          throw new WorkflowVersionConflictError();
        }
      }
      throw error;
    }
  }
}
