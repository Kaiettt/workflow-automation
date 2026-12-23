import { Injectable } from '@nestjs/common';
import {
  RestoreWorkflowVersionInput,
  RestoreWorkflowVersionResult,
  WorkflowVersionRepository,
} from '../../domain/repositories/workflow-version.repository';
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

  async restoreVersion(
    input: RestoreWorkflowVersionInput,
  ): Promise<RestoreWorkflowVersionResult> {
    return this.prisma.$transaction(async (tx) => {
      let newPublishedVersionNumber: number | undefined;
      let newPublishedVersionId: string | undefined;
      let backupWorkflowId: string | undefined;

      if (input.publishCurrentDraft && input.currentDefinition !== null) {
        const maxVersion = await tx.workflowVersion.aggregate({
          where: { workflowId: input.workflowId },
          _max: { versionNumber: true },
        });
        const nextVersionNumber = (maxVersion._max.versionNumber ?? 0) + 1;
        const published = await tx.workflowVersion.create({
          data: {
            workflowId: input.workflowId,
            versionNumber: nextVersionNumber,
            definition: input.currentDefinition as Prisma.InputJsonValue,
            publishedById: input.userId,
          },
        });
        newPublishedVersionNumber = published.versionNumber;
        newPublishedVersionId = published.id;

        await tx.workflow.update({
          where: { id: input.workflowId },
          data: { currentVersionId: published.id },
        });
      }

      if (input.createBackup && input.currentDefinition !== null) {
        const backup = await tx.workflow.create({
          data: {
            name:
              input.backupWorkflowName ||
              `[Backup] ${input.workflowName} - ${new Date().toISOString()}`,
            ownerId: input.ownerId,
            status: 'DRAFT',
            draft: {
              create: {
                definition: input.currentDefinition as Prisma.InputJsonValue,
              },
            },
          },
        });
        backupWorkflowId = backup.id;
      }

      const updatedDraft = await tx.workflowDraft.upsert({
        where: { workflowId: input.workflowId },
        update: {
          definition: input.targetVersion.definition as Prisma.InputJsonValue,
          validationErrors: Prisma.JsonNull,
          updatedAt: new Date(),
        },
        create: {
          workflowId: input.workflowId,
          definition: input.targetVersion.definition as Prisma.InputJsonValue,
          updatedAt: new Date(),
        },
      });

      return {
        newPublishedVersionNumber,
        newPublishedVersionId,
        backupWorkflowId,
        draftUpdatedAt: updatedDraft.updatedAt,
      };
    });
  }
}
