import { Module } from '@nestjs/common';
import { NodeLibraryModule, NodeTypePolicyPort } from '@app/node-library';
import { CqrsModule } from '@nestjs/cqrs';
import { PrismaModule } from '@app/database';
import { AuthModule } from '@app/auth';
import { ExecutionController } from './presentation/http/execution.controller';
import { StartExecutionHandler } from './application/commands/start-execution/start-execution.command';
import { EnqueueExecutionHandler } from './application/commands/enqueue-execution/enqueue-execution.command';
import { GetExecutionHandler } from './application/queries/get-execution/get-execution.query';
import { ListExecutionsHandler } from './application/queries/list-executions/list-executions.query';
import { WorkflowEngine } from './application/services/workflow-engine';
import { ExecutionStarter } from './application/services/execution-starter';
import { ExecutionQueuePort } from './application/ports/execution-queue.port';
import {
  BullMqExecutionQueue,
  executionQueueImports,
} from './infrastructure/queue/execution-queue.module';
import { ExecutionProcessor } from './infrastructure/queue/execution.processor';
import { ScheduleRegistrar } from './application/ports/schedule-registrar.port';
import {
  BullMqScheduleRegistrar,
  scheduleQueueImports,
} from './infrastructure/queue/schedule-queue.module';
import { ScheduleProcessor } from './infrastructure/queue/schedule.processor';
import { ExecutionRepository } from './domain/repositories/execution.repository';
import { PrismaExecutionRepository } from './infrastructure/persistence/prisma-execution.repository';
import { NodeCatalogPort } from './application/ports/node-catalog.port';
import { NodeCatalogAdapter } from './infrastructure/adapters/node-catalog.adapter';
import { LlmProvider } from './application/ports/llm-provider.port';
import { LlmProviderRegistry } from './application/services/llm-provider.registry';
import { AnthropicLlmAdapter } from './infrastructure/llm/anthropic-llm.adapter';
import { OpenAiLlmAdapter } from './infrastructure/llm/openai-llm.adapter';
import { GeminiLlmAdapter } from './infrastructure/llm/gemini-llm.adapter';
import { ManualTriggerExecutor } from './application/executors/manual-trigger-executor';
import { PassThroughTriggerExecutor } from './application/executors/pass-through-trigger-executor';
import { NodeKeys } from './domain/constants/execution.constants';
import { packageExecutors } from './application/executors/package-action-executor';
import { AppsModule, PackageRegistry } from '@app/apps';
import { SubscriptionModule } from '@app/subscription';
import { GoogleSheetReadRowsExecutor } from './application/executors/google-sheet-read-rows-executor';
import { FilterExecutor } from './application/executors/filter-executor';
import { IfExecutor } from './application/executors/if-executor';
import { SwitchExecutor } from './application/executors/switch-executor';
import { SetFieldsExecutor } from './application/executors/set-fields-executor';
import { ChatMemoryExecutor } from './application/executors/chat-memory-executor';
import { ChatMemoryPort } from './application/ports/chat-memory.port';
import { RedisChatMemory } from './infrastructure/memory/redis-chat-memory';
import { GmailSendExecutor } from './application/executors/gmail-send-executor';
import { AggregateExecutor } from './application/executors/aggregate-executor';
import {
  LlmGenerateExecutor,
  parseMaxItemsCeiling,
} from './application/executors/llm-generate-executor';
import { INodeExecutor } from './domain/entities/node-executor';
import { ExecutionEventPublisher } from './application/ports/execution-event-publisher.port';
import { InMemoryExecutionEventPublisher } from './infrastructure/events/in-memory-execution-event.publisher';
import { ExecutionStreamService } from './application/services/execution-stream.service';
import { NodeConfigResolver } from './application/services/node-config-resolver';
import { NodeExecutionObserver } from './application/services/node-execution-observer';
import { OnceExecutionStrategy } from './application/services/strategies/once-execution.strategy';
import { PerItemExecutionStrategy } from './application/services/strategies/per-item-execution.strategy';
import { NodeRunner } from './application/services/node-runner';

@Module({
  imports: [
    CqrsModule,
    PrismaModule,
    SubscriptionModule,
    AuthModule,
    AppsModule,
    NodeLibraryModule,
    ...executionQueueImports,
    ...scheduleQueueImports,
  ],
  controllers: [ExecutionController],
  providers: [
    ManualTriggerExecutor,
    GoogleSheetReadRowsExecutor,
    FilterExecutor,
    IfExecutor,
    SwitchExecutor,
    SetFieldsExecutor,
    GmailSendExecutor,
    AggregateExecutor,
    { provide: ChatMemoryPort, useClass: RedisChatMemory },
    {
      provide: ChatMemoryExecutor,
      useFactory: (memory: ChatMemoryPort) => new ChatMemoryExecutor(memory),
      inject: [ChatMemoryPort],
    },
    AnthropicLlmAdapter,
    OpenAiLlmAdapter,
    GeminiLlmAdapter,
    {
      provide: 'LLM_PROVIDERS',
      useFactory: (
        anthropic: AnthropicLlmAdapter,
        openai: OpenAiLlmAdapter,
        gemini: GeminiLlmAdapter,
      ): LlmProvider[] => [anthropic, openai, gemini],
      inject: [AnthropicLlmAdapter, OpenAiLlmAdapter, GeminiLlmAdapter],
    },
    {
      provide: LlmProviderRegistry,
      useFactory: (providers: LlmProvider[]) =>
        new LlmProviderRegistry(providers),
      inject: ['LLM_PROVIDERS'],
    },
    {
      provide: LlmGenerateExecutor,
      useFactory: (registry: LlmProviderRegistry) =>
        new LlmGenerateExecutor(
          registry,
          parseMaxItemsCeiling(process.env['LLM_MAX_ITEMS']),
        ),
      inject: [LlmProviderRegistry],
    },
    { provide: ExecutionRepository, useClass: PrismaExecutionRepository },
    {
      provide: ExecutionEventPublisher,
      useClass: InMemoryExecutionEventPublisher,
    },
    { provide: NodeCatalogPort, useClass: NodeCatalogAdapter },
    {
      provide: 'NODE_EXECUTORS',
      useFactory: (
        manualTriggerExecutor: ManualTriggerExecutor,
        googleSheetReadRowsExecutor: GoogleSheetReadRowsExecutor,
        filterExecutor: FilterExecutor,
        ifExecutor: IfExecutor,
        switchExecutor: SwitchExecutor,
        setFieldsExecutor: SetFieldsExecutor,
        chatMemoryExecutor: ChatMemoryExecutor,
        gmailSendExecutor: GmailSendExecutor,
        aggregateExecutor: AggregateExecutor,
        llmGenerateExecutor: LlmGenerateExecutor,
        packages: PackageRegistry,
      ): INodeExecutor[] => [
        manualTriggerExecutor,
        new PassThroughTriggerExecutor(NodeKeys.TRIGGER_SCHEDULE),
        googleSheetReadRowsExecutor,
        filterExecutor,
        ifExecutor,
        switchExecutor,
        setFieldsExecutor,
        chatMemoryExecutor,
        gmailSendExecutor,
        aggregateExecutor,
        llmGenerateExecutor,
        // Nodes of integration packages (webhook, messenger…).
        ...packageExecutors(packages),
      ],
      inject: [
        ManualTriggerExecutor,
        GoogleSheetReadRowsExecutor,
        FilterExecutor,
        IfExecutor,
        SwitchExecutor,
        SetFieldsExecutor,
        ChatMemoryExecutor,
        GmailSendExecutor,
        AggregateExecutor,
        LlmGenerateExecutor,
        PackageRegistry,
      ],
    },
    {
      provide: 'NODE_EXECUTORS_MAP',
      useFactory: (executors: INodeExecutor[]) =>
        new Map(executors.map((e) => [e.key, e])),
      inject: ['NODE_EXECUTORS'],
    },
    NodeConfigResolver,
    NodeExecutionObserver,
    OnceExecutionStrategy,
    PerItemExecutionStrategy,
    {
      provide: NodeRunner,
      useFactory: (
        configResolver: NodeConfigResolver,
        observer: NodeExecutionObserver,
        onceStrategy: OnceExecutionStrategy,
        perItemStrategy: PerItemExecutionStrategy,
        executorsMap: ReadonlyMap<string, INodeExecutor>,
        policy: NodeTypePolicyPort,
      ) =>
        new NodeRunner(
          configResolver,
          observer,
          onceStrategy,
          perItemStrategy,
          executorsMap,
          policy,
        ),
      inject: [
        NodeConfigResolver,
        NodeExecutionObserver,
        OnceExecutionStrategy,
        PerItemExecutionStrategy,
        'NODE_EXECUTORS_MAP',
        NodeTypePolicyPort,
      ],
    },
    {
      provide: WorkflowEngine,
      useFactory: (
        repository: ExecutionRepository,
        catalog: NodeCatalogPort,
        runner: NodeRunner,
        observer: NodeExecutionObserver,
        publisher: ExecutionEventPublisher,
      ) => new WorkflowEngine(repository, catalog, runner, observer, publisher),
      inject: [
        ExecutionRepository,
        NodeCatalogPort,
        NodeRunner,
        NodeExecutionObserver,
        ExecutionEventPublisher,
      ],
    },
    { provide: ExecutionQueuePort, useClass: BullMqExecutionQueue },
    { provide: ScheduleRegistrar, useClass: BullMqScheduleRegistrar },
    ExecutionStarter,
    ExecutionProcessor,
    ScheduleProcessor,
    ExecutionStreamService,
    StartExecutionHandler,
    EnqueueExecutionHandler,
    GetExecutionHandler,
    ListExecutionsHandler,
  ],
  exports: [ScheduleRegistrar],
})
export class ExecutionModule {}
