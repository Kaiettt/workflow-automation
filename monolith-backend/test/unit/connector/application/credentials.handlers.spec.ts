import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { EncryptionUtil } from '@app/shared/utils/encryption.util';
import { Connector } from '@app/connector/domain/entities/connector.entity';
import { ConnectorCredential } from '@app/connector/domain/entities/connector-credential.entity';
import { ConnectorAuthType } from '@app/connector/domain/enums/connector-auth-type.enum';
import { ConnectorRepository } from '@app/connector/domain/repositories/connector.repository';
import { ConnectorCredentialRepository } from '@app/connector/domain/repositories/connector-credential.repository';
import {
  CreateApiKeyCredentialCommand,
  CreateApiKeyCredentialHandler,
} from '@app/connector/application/commands/create-api-key-credential.command';
import {
  ListCredentialsHandler,
  ListCredentialsQuery,
} from '@app/connector/application/queries/list-credentials.query';
import { credentialConfigSchema } from '@app/apps';
import { createMessengerPackage } from '@app/apps/messenger/messenger.package';
import { FakeMetaGraph } from '@test/support/apps/fake-meta-graph';
import { InMemoryConnectorPolicyRepository } from '@test/support/connector/in-memory-connector-policy.repository';

// An OAuth2 credential type of an integration package: App ID / App Secret
// are typed into a form, tokens come later from the OAuth2 callback.
const MESSENGER_CREDENTIAL_SCHEMA = credentialConfigSchema(
  createMessengerPackage(new FakeMetaGraph()).credentials[0],
);

const connectors = [
  new Connector(
    'c-openai',
    'openai',
    'OpenAI',
    ConnectorAuthType.API_KEY,
    {},
    true,
  ),
  new Connector('c-off', 'old', 'Old', ConnectorAuthType.API_KEY, {}, false),
  new Connector(
    'c-messenger',
    'facebookMessengerOAuth2',
    'Facebook Messenger account',
    ConnectorAuthType.OAUTH2,
    MESSENGER_CREDENTIAL_SCHEMA,
    true,
  ),
  new Connector(
    'c-google',
    'google',
    'Google',
    ConnectorAuthType.OAUTH2,
    {},
    true,
  ),
];

class MemoryConnectorRepository extends ConnectorRepository {
  findAllActive(): Promise<Connector[]> {
    return Promise.resolve(connectors.filter((c) => c.isActive));
  }
  findByKey(key: string): Promise<Connector | null> {
    return Promise.resolve(connectors.find((c) => c.key === key) ?? null);
  }
}

class MemoryCredentialRepository extends ConnectorCredentialRepository {
  rows: ConnectorCredential[] = [];

  save(): Promise<void> {
    return Promise.resolve();
  }

  create(credential: ConnectorCredential): Promise<ConnectorCredential> {
    const saved = new ConnectorCredential(
      `cred-${this.rows.length + 1}`,
      credential.connectorId,
      credential.ownerId,
      credential.name,
      credential.encryptedSecret,
      null,
      undefined,
      new Date('2026-10-17T00:00:00Z'),
    );
    this.rows.push(saved);
    return Promise.resolve(saved);
  }

  findByOwnerAndConnector(
    ownerId: string,
    connectorId: string,
  ): Promise<ConnectorCredential[]> {
    return Promise.resolve(
      this.rows.filter(
        (row) => row.ownerId === ownerId && row.connectorId === connectorId,
      ),
    );
  }

  findStoredById(credentialId: string) {
    const row = this.rows.find((item) => item.id === credentialId);
    if (!row) return Promise.resolve(null);
    return Promise.resolve({
      id: row.id as string,
      connectorId: row.connectorId,
      ownerId: row.ownerId,
      name: row.name,
      connectorKey: 'google',
      encryptedSecret: row.encryptedSecret,
    });
  }

  updateSecret(credentialId: string, encryptedSecret: string): Promise<void> {
    const row = this.rows.find((item) => item.id === credentialId);
    if (row) {
      const index = this.rows.indexOf(row);
      this.rows[index] = new ConnectorCredential(
        row.id,
        row.connectorId,
        row.ownerId,
        row.name,
        encryptedSecret,
        row.lastTestedAt,
        row.lastTestStatus,
        row.createdAt,
        row.updatedAt,
      );
    }
    return Promise.resolve();
  }
}

describe('credential handlers', () => {
  const encryptionKey = randomBytes(32).toString('hex');
  let previousKey: string | undefined;
  let credentials: MemoryCredentialRepository;
  let policyPort: InMemoryConnectorPolicyRepository;
  let create: CreateApiKeyCredentialHandler;
  let list: ListCredentialsHandler;

  beforeEach(() => {
    previousKey = process.env['ENCRYPTION_KEY'];
    process.env['ENCRYPTION_KEY'] = encryptionKey;
    credentials = new MemoryCredentialRepository();
    policyPort = new InMemoryConnectorPolicyRepository();
    create = new CreateApiKeyCredentialHandler(
      new MemoryConnectorRepository(),
      credentials,
      policyPort,
    );
    list = new ListCredentialsHandler(
      new MemoryConnectorRepository(),
      credentials,
    );
  });

  afterEach(() => {
    if (previousKey === undefined) delete process.env['ENCRYPTION_KEY'];
    else process.env['ENCRYPTION_KEY'] = previousKey;
  });

  describe('CreateApiKeyCredentialHandler', () => {
    it('stores the typed fields of a package OAuth2 credential, trimmed', async () => {
      await create.execute(
        new CreateApiKeyCredentialCommand(
          'facebookMessengerOAuth2',
          'u1',
          'Shop app',
          {
            client_id: ' 112233 ',
            client_secret: ' EAAsecret ',
            unknown_field: 'dropped',
          },
        ),
      );

      const stored = credentials.rows[0];
      expect(stored.connectorId).toBe('c-messenger');
      expect(stored.encryptedSecret).not.toContain('EAAsecret');
      expect(
        JSON.parse(
          EncryptionUtil.decrypt(stored.encryptedSecret, encryptionKey),
        ),
      ).toEqual({ client_id: '112233', client_secret: 'EAAsecret' });
    });

    it('names the missing required fields of a multi-field connector', async () => {
      await expect(
        create.execute(
          new CreateApiKeyCredentialCommand(
            'facebookMessengerOAuth2',
            'u1',
            'Shop app',
            { client_id: '112233', client_secret: '  ' },
          ),
        ),
      ).rejects.toThrow('client_secret must not be blank');
      await expect(
        create.execute(
          new CreateApiKeyCredentialCommand(
            'facebookMessengerOAuth2',
            'u1',
            'Shop',
            'EAA',
          ),
        ),
      ).rejects.toThrow(BadRequestException);
      expect(credentials.rows).toHaveLength(0);
    });

    it('stores the key encrypted and returns a summary without it', async () => {
      const summary = await create.execute(
        new CreateApiKeyCredentialCommand(
          'openai',
          'u1',
          ' My key ',
          ' sk-abc123 ',
        ),
      );

      expect(summary).toEqual({
        id: 'cred-1',
        connectorKey: 'openai',
        name: 'My key',
        createdAt: new Date('2026-10-17T00:00:00Z'),
      });
      expect(JSON.stringify(summary)).not.toContain('sk-abc123');

      const stored = credentials.rows[0];
      expect(stored.ownerId).toBe('u1');
      expect(stored.connectorId).toBe('c-openai');
      expect(stored.encryptedSecret).not.toContain('sk-abc123');
      expect(
        JSON.parse(
          EncryptionUtil.decrypt(stored.encryptedSecret, encryptionKey),
        ),
      ).toEqual({ api_key: 'sk-abc123' });
    });

    it('rejects an unknown or inactive connector', async () => {
      for (const key of ['nope', 'old']) {
        await expect(
          create.execute(
            new CreateApiKeyCredentialCommand(key, 'u1', 'n', 'k'),
          ),
        ).rejects.toThrow(NotFoundException);
      }
    });

    it('rejects a connector that does not use an API key', async () => {
      await expect(
        create.execute(
          new CreateApiKeyCredentialCommand('google', 'u1', 'n', 'k'),
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects with ConflictException CONNECTOR_NEW_CREDENTIALS_DISABLED when policy disables new credentials (BDD-CM-05)', async () => {
      policyPort.setPolicy('c-openai', false, 1);

      await expect(
        create.execute(
          new CreateApiKeyCredentialCommand('openai', 'u1', 'Test', 'sk-key'),
        ),
      ).rejects.toThrow(ConflictException);

      try {
        await create.execute(
          new CreateApiKeyCredentialCommand('openai', 'u1', 'Test', 'sk-key'),
        );
      } catch (error) {
        expect((error as ConflictException).getResponse()).toMatchObject({
          code: 'CONNECTOR_NEW_CREDENTIALS_DISABLED',
        });
      }
      expect(credentials.rows).toHaveLength(0);
    });

    it('rejects a blank name or key', async () => {
      await expect(
        create.execute(
          new CreateApiKeyCredentialCommand('openai', 'u1', '  ', 'k'),
        ),
      ).rejects.toThrow(BadRequestException);
      await expect(
        create.execute(
          new CreateApiKeyCredentialCommand('openai', 'u1', 'n', '  '),
        ),
      ).rejects.toThrow(BadRequestException);
      expect(credentials.rows).toHaveLength(0);
    });

    it('refuses to store a key when no encryption key is configured', async () => {
      delete process.env['ENCRYPTION_KEY'];
      await expect(
        create.execute(
          new CreateApiKeyCredentialCommand('openai', 'u1', 'n', 'k'),
        ),
      ).rejects.toThrow('ENCRYPTION_KEY');
      expect(credentials.rows).toHaveLength(0);
    });
  });

  describe('ListCredentialsHandler', () => {
    it("lists only the caller's credentials of that connector, with no secret", async () => {
      await create.execute(
        new CreateApiKeyCredentialCommand('openai', 'u1', 'mine', 'k1'),
      );
      await create.execute(
        new CreateApiKeyCredentialCommand('openai', 'u2', 'theirs', 'k2'),
      );

      const result = await list.execute(
        new ListCredentialsQuery('openai', 'u1'),
      );

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ connectorKey: 'openai', name: 'mine' });
      expect(Object.keys(result[0]).sort()).toEqual([
        'connectorKey',
        'createdAt',
        'id',
        'name',
      ]);
    });

    it('returns an empty list when the user has none', async () => {
      expect(
        await list.execute(new ListCredentialsQuery('openai', 'u1')),
      ).toEqual([]);
    });

    it('rejects an unknown connector', async () => {
      await expect(
        list.execute(new ListCredentialsQuery('nope', 'u1')),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
