import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus } from '@nestjs/cqrs';
import { PackageRegistry } from '@app/apps';
import { CredentialVault } from '@app/connector/application/credential-vault';
import { TriggerRepository } from '@app/triggers/domain/trigger.repository';
import type { Listener } from '@app/triggers/domain/trigger.types';
import { WebhookDedupPort } from '@app/triggers/application/ports/webhook-dedup.port';
import { TestEventStore } from '@app/triggers/application/ports/test-event.store';
import { SessionAccessPort } from '@app/auth/application/session-access.port';
import {
  ReceiveWebhookCommand,
  ReceiveWebhookHandler,
} from '@app/triggers/application/commands/receive-webhook.command';
import { QuotaExceededException } from '@app/subscription';

const webhookCommand = new ReceiveWebhookCommand('ep-1', {
  method: 'POST',
  headers: {},
  query: {},
  body: { hello: 'world' },
  rawBody: Buffer.from('{"hello":"world"}'),
});

const listener: Listener = {
  id: 'listener-1',
  workflowId: 'wf-1',
  workflowVersionId: 'wv-1',
  nodeId: 'node-1',
  nodeKey: 'webhook-node',
  endpointId: 'ep-1',
  credentialId: null,
  parameters: {},
};

describe('ReceiveWebhookHandler [SCENARIO-SUB-03], [SCENARIO-SUB-04]', () => {
  let handler: ReceiveWebhookHandler;
  let registry: jest.Mocked<PackageRegistry>;
  let repository: jest.Mocked<TriggerRepository>;
  let vault: jest.Mocked<CredentialVault>;
  let dedup: jest.Mocked<WebhookDedupPort>;
  let tests: jest.Mocked<TestEventStore>;
  let commandBus: jest.Mocked<CommandBus>;
  let access: jest.Mocked<SessionAccessPort>;

  beforeEach(async () => {
    registry = {
      trigger: jest.fn().mockReturnValue({
        webhook: {
          scope: 'node',
          handle: jest.fn().mockResolvedValue({
            status: 200,
            events: [{ id: 'evt-1', json: { hello: 'world' } }],
          }),
          accepts: jest.fn().mockReturnValue(true),
        },
      }),
    } as any;

    repository = {
      findEndpoint: jest.fn().mockResolvedValue({
        id: 'ep-1',
        nodeKey: 'webhook-node',
        ownerId: 'owner-1',
      }),
      listenersOfEndpoint: jest.fn().mockResolvedValue([listener]),
      findWorkflow: jest.fn().mockResolvedValue({
        id: 'wf-1',
        ownerId: 'owner-1',
      }),
    } as any;

    vault = {
      findOwned: jest.fn(),
    } as any;

    dedup = {
      claim: jest.fn().mockResolvedValue(true),
    } as any;

    tests = {
      waitingFor: jest.fn().mockResolvedValue([]),
      save: jest.fn(),
    } as any;

    commandBus = {
      execute: jest.fn(),
    } as any;

    access = {
      isActive: jest.fn().mockResolvedValue(true),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReceiveWebhookHandler,
        { provide: PackageRegistry, useValue: registry },
        { provide: TriggerRepository, useValue: repository },
        { provide: CredentialVault, useValue: vault },
        { provide: WebhookDedupPort, useValue: dedup },
        { provide: TestEventStore, useValue: tests },
        { provide: CommandBus, useValue: commandBus },
        { provide: SessionAccessPort, useValue: access },
      ],
    }).compile();

    handler = module.get<ReceiveWebhookHandler>(ReceiveWebhookHandler);
  });

  it('enqueues execution and returns 200 when workflow owner has remaining quota [SCENARIO-SUB-03]', async () => {
    commandBus.execute.mockResolvedValue('exec-1');

    const result = await handler.execute(webhookCommand);

    expect(result.outcome).toBe('handled');
    if (result.outcome === 'handled') {
      expect(result.status).toBe(200);
      expect(result.body).toEqual({
        success: true,
        data: { started: ['exec-1'], ignored: 0 },
      });
    }
  });

  it('returns HTTP 429 when workflow owner execution quota is exhausted [SCENARIO-SUB-04]', async () => {
    commandBus.execute.mockRejectedValue(
      new QuotaExceededException(
        'Monthly execution quota exceeded. Please upgrade your plan.',
      ),
    );

    const result = await handler.execute(webhookCommand);

    expect(result.outcome).toBe('handled');
    if (result.outcome === 'handled') {
      expect(result.status).toBe(429);
      expect(result.body).toEqual(
        expect.objectContaining({
          error: 'QUOTA_EXCEEDED',
        }),
      );
    }
  });

  it('returns a successful response when a later listener can start despite a quota error', async () => {
    repository.listenersOfEndpoint.mockResolvedValue([
      listener,
      {
        ...listener,
        id: 'listener-2',
        workflowId: 'wf-2',
        workflowVersionId: 'wv-2',
      },
    ]);
    commandBus.execute
      .mockRejectedValueOnce(new QuotaExceededException('Quota exceeded'))
      .mockResolvedValueOnce('exec-2');

    await expect(handler.execute(webhookCommand)).resolves.toMatchObject({
      outcome: 'handled',
      status: 200,
      body: { success: true, data: { started: ['exec-2'], ignored: 0 } },
    });
    expect(commandBus.execute).toHaveBeenCalledTimes(2);
  });

  it('delivers a waiting test event before ignoring a duplicate for active listeners', async () => {
    const listen = {
      id: 'test-1',
      userId: 'owner-1',
      workflowId: 'wf-1',
      nodeId: 'node-1',
      endpointId: 'ep-1',
      nodeKey: 'webhook-node',
      parameters: {},
      status: 'waiting' as const,
      event: null,
      expiresAt: '2026-01-01T00:02:00Z',
    };
    tests.waitingFor.mockResolvedValue([listen]);
    dedup.claim.mockResolvedValue(false);

    await expect(handler.execute(webhookCommand)).resolves.toMatchObject({
      outcome: 'handled',
      status: 200,
      body: { success: true, data: { started: [], ignored: 1 } },
    });
    expect(tests.save).toHaveBeenCalledWith({
      ...listen,
      status: 'received',
      event: { hello: 'world' },
    });
    expect(tests.save.mock.invocationCallOrder[0]).toBeLessThan(
      dedup.claim.mock.invocationCallOrder[0],
    );
    expect(commandBus.execute).not.toHaveBeenCalled();
  });
});
