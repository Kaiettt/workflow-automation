import { seedWorkflowNodes } from '../../prisma/seed-workflow-nodes';
import { PrismaClient } from '@prisma/client';
import {
  CheckSheetsWriteHandler,
  CheckSheetsWriteQuery,
} from '@app/integrations/application/queries/check-sheets-write.query';
import { CredentialVault } from '@app/connector/application/credential-vault';
import { ConnectorCredentialRepository } from '@app/connector/domain/repositories/connector-credential.repository';
import { EncryptionUtil } from '@app/shared/utils/encryption.util';

it('G01 seeds twice with stable keys and preserves the existing Sheets definition', async () => {
  const catalog = new Map<string, unknown>([
    ['integration.google_sheet.readRows', {}],
  ]);
  type Entry = { where: { key: string }; data?: unknown; create?: unknown };
  const tx = {
    nodeTypeDefinition: {
      upsert: ({ where, create }: Entry) =>
        Promise.resolve(catalog.set(where.key, create)),
      update: ({ where, data }: Entry) => {
        expect(catalog.has(where.key)).toBe(true);
        return Promise.resolve(catalog.set(where.key, data));
      },
    },
  };
  const db = {
    $transaction: (run: (client: typeof tx) => Promise<void>) => run(tx),
  } as unknown as PrismaClient;
  await seedWorkflowNodes(db);
  await seedWorkflowNodes(db);
  expect([...catalog.keys()]).toEqual([
    'integration.google_sheet.readRows',
    'control.wait',
    'data.mergeByKey',
    'data.splitOut',
    'data.removeDuplicates',
  ]);
  expect(catalog.get('integration.google_sheet.readRows')).toMatchObject({
    configSchema: { properties: { operation: { default: 'read' } } },
  });
});
it('G04 checks actual scope on the owner Google credential at publish', async () => {
  const original = process.env.ENCRYPTION_KEY;
  const key = 'a'.repeat(64);
  process.env.ENCRYPTION_KEY = key;
  try {
    const findStoredById = jest.fn();
    const credentialRepository = {
      findStoredById,
      save: jest.fn(),
      create: jest.fn(),
      findByOwnerAndConnector: jest.fn(),
      updateSecret: jest.fn(),
    } as unknown as ConnectorCredentialRepository;
    const handler = new CheckSheetsWriteHandler(
      new CredentialVault(credentialRepository),
    );
    const query = new CheckSheetsWriteQuery(
      '33333333-3333-3333-3333-333333333331',
      'owner',
    );
    for (const suffix of ['.readonly', '']) {
      findStoredById.mockResolvedValueOnce({
        id: query.credentialId,
        connectorId: 'google-connector',
        ownerId: 'owner',
        name: 'Google credential',
        connectorKey: 'google',
        encryptedSecret: EncryptionUtil.encrypt(
          JSON.stringify({
            scope: 'https://www.googleapis.com/auth/spreadsheets' + suffix,
          }),
          key,
        ),
      });
      expect(await handler.execute(query)).toBe(suffix === '');
    }

    findStoredById.mockResolvedValueOnce({
      id: query.credentialId,
      connectorId: 'google-connector',
      ownerId: 'another-owner',
      name: 'Google credential',
      connectorKey: 'google',
      encryptedSecret: EncryptionUtil.encrypt(
        JSON.stringify({
          scope: 'https://www.googleapis.com/auth/spreadsheets',
        }),
        key,
      ),
    });
    expect(await handler.execute(query)).toBe(false);

    expect(findStoredById).toHaveBeenCalledWith(query.credentialId);
  } finally {
    if (original === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = original;
  }
});
