import { BadRequestException, ExecutionContext } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { AdminConnectorsController } from '@app/admin/presentation/http/controllers/admin-connectors.controller';
import { AdminMutationFieldsGuard } from '@app/admin/presentation/http/guards/admin-mutation-fields.guard';
import { ChangeConnectorPolicyCommand } from '@app/connector/application/commands/change-connector-policy.command';
import { AdminReadQuery } from '@app/admin/application/queries/admin-read.query';
import {
  readAdminConnector,
  readAdminConnectors,
} from '@app/admin/infrastructure/persistence/prisma-admin-connectors';
import type { PrismaService } from '@app/database';
import { Reflector } from '@nestjs/core';

describe('Admin Connectors API (Slice 5 & 6)', () => {
  let controller: AdminConnectorsController;
  let queries: jest.Mocked<QueryBus>;
  let commands: jest.Mocked<CommandBus>;

  beforeEach(() => {
    queries = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<QueryBus>;

    commands = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<CommandBus>;

    controller = new AdminConnectorsController(queries, commands);
  });

  describe('GET /api/admin/connectors', () => {
    it('executes AdminReadQuery with parsed filters (BDD-CM-01)', async () => {
      queries.execute.mockResolvedValueOnce({
        items: [
          {
            id: 'c1',
            key: 'google',
            name: 'Google',
            authType: 'OAUTH2',
            isActive: true,
            allowNewCredentials: true,
            revision: 0,
            credentialCount: 5,
            workflowCount: 2,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
        total: 1,
        page: 1,
        pageSize: 20,
      });

      const res = await controller.connectors({
        page: 1,
        pageSize: 20,
        q: 'google',
        authType: 'OAUTH2',
        isActive: 'true',
        allowNewCredentials: 'true',
      });

      expect(res.success).toBe(true);
      expect(queries.execute).toHaveBeenCalledWith(
        new AdminReadQuery({
          kind: 'connectors',
          filter: {
            page: 1,
            pageSize: 20,
            q: 'google',
            authType: 'OAUTH2',
            isActive: true,
            allowNewCredentials: true,
          },
        }),
      );
      const data = res.data as { items: Array<{ key: string }> };
      expect(data.items[0]?.key).toBe('google');
    });
  });

  describe('GET /api/admin/connectors/:id', () => {
    it('fetches single connector detail by ID (BDD-CM-01)', async () => {
      queries.execute.mockResolvedValueOnce({
        id: 'c1',
        key: 'google',
        name: 'Google',
        nodeTypes: [{ id: 'n1', key: 'google.gmail.send' }],
      });

      const res = await controller.connector('c1');
      expect(res.success).toBe(true);
      expect(queries.execute).toHaveBeenCalledWith(
        new AdminReadQuery({ kind: 'connector', id: 'c1' }),
      );
    });
  });

  describe('PATCH /api/admin/connectors/:id/credential-policy', () => {
    it('dispatches ChangeConnectorPolicyCommand with actor ID (BDD-CM-02)', async () => {
      commands.execute.mockResolvedValueOnce({
        connectorId: 'c1',
        allowNewCredentials: false,
        revision: 2,
        updatedAt: new Date(),
      });

      const res = await controller.credentialPolicy(
        'c1',
        {
          allowNewCredentials: false,
          reason: 'Bảo trì connector',
          expectedRevision: 1,
        },
        {
          id: 'admin-99',
          email: 'admin@flow.test',
          name: 'Admin',
          role: 'ADMIN',
        },
      );

      expect(res.success).toBe(true);
      expect(commands.execute).toHaveBeenCalledWith(
        new ChangeConnectorPolicyCommand({
          connectorId: 'c1',
          allowNewCredentials: false,
          reason: 'Bảo trì connector',
          expectedRevision: 1,
          adminId: 'admin-99',
        }),
      );
      const data = res.data as { allowNewCredentials: boolean };
      expect(data.allowNewCredentials).toBe(false);
    });
  });

  describe('AdminMutationFieldsGuard for credential-policy', () => {
    it('allows valid body fields: expectedRevision, reason, allowNewCredentials', () => {
      const reflector = new Reflector();
      jest
        .spyOn(reflector, 'get')
        .mockReturnValue(['expectedRevision', 'reason', 'allowNewCredentials']);
      const guard = new AdminMutationFieldsGuard(reflector);

      const context = {
        getHandler: () => {},
        switchToHttp: () => ({
          getRequest: () => ({
            body: {
              expectedRevision: 1,
              reason: 'Bảo trì',
              allowNewCredentials: false,
            },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(guard.canActivate(context)).toBe(true);
    });

    it('rejects unsupported fields in policy mutation', () => {
      const reflector = new Reflector();
      jest
        .spyOn(reflector, 'get')
        .mockReturnValue(['expectedRevision', 'reason', 'allowNewCredentials']);
      const guard = new AdminMutationFieldsGuard(reflector);

      const context = {
        getHandler: () => {},
        switchToHttp: () => ({
          getRequest: () => ({
            body: {
              expectedRevision: 1,
              reason: 'Bảo trì',
              allowNewCredentials: false,
              unexpectedField: 'malicious',
            },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(context)).toThrow(BadRequestException);
    });
  });
});

describe('Admin connector usage', () => {
  it('counts distinct workflows consistently in list and detail', async () => {
    const createdAt = new Date('2026-01-01');
    const connector = {
      id: 'c1',
      key: 'google',
      name: 'Google',
      authType: 'OAUTH2',
      isActive: true,
      policy: null,
      _count: { credentials: 1 },
      createdAt,
    };
    const nodeType = { key: 'google.gmail.send', connectorId: connector.id };
    const credential = { id: 'credential-1', connectorId: connector.id };
    const workflows = [
      {
        id: 'workflow-1',
        currentVersion: {
          definition: {
            nodes: [
              { data: { nodeType: nodeType.key, credentialId: credential.id } },
              { data: { nodeKey: nodeType.key } },
            ],
          },
        },
      },
      {
        id: 'workflow-2',
        currentVersion: {
          definition: { nodes: [{ data: { credentialId: credential.id } }] },
        },
      },
      { id: 'workflow-3', currentVersion: null },
    ];
    const prisma = {
      $transaction: jest.fn((queries: Promise<unknown>[]) =>
        Promise.all(queries),
      ),
      connector: {
        findMany: jest.fn().mockResolvedValue([connector]),
        count: jest.fn().mockResolvedValue(1),
        findUnique: jest.fn().mockResolvedValue({
          ...connector,
          nodeTypes: [nodeType],
        }),
      },
      workflow: { findMany: jest.fn().mockResolvedValue(workflows) },
      nodeTypeDefinition: { findMany: jest.fn().mockResolvedValue([nodeType]) },
      connectorCredential: {
        findMany: jest.fn().mockResolvedValue([credential]),
      },
    } as unknown as PrismaService;

    const list = await readAdminConnectors(prisma, { page: 1, pageSize: 20 });
    const detail = await readAdminConnector(prisma, connector.id);

    expect(list.items[0]).toMatchObject({
      credentialCount: 1,
      workflowCount: 2,
      allowNewCredentials: true,
      revision: 0,
      updatedAt: createdAt,
    });
    expect(detail).toEqual({ ...list.items[0], nodeTypes: [nodeType] });
  });
});
