import { ConnectorCredential } from '../entities/connector-credential.entity';

export interface StoredConnectorCredentialRecord {
  id: string;
  connectorId: string;
  ownerId: string;
  name: string;
  connectorKey: string;
  encryptedSecret: string;
}

export abstract class ConnectorCredentialRepository {
  abstract save(credential: ConnectorCredential): Promise<void>;
  abstract create(
    credential: ConnectorCredential,
  ): Promise<ConnectorCredential>;
  abstract findByOwnerAndConnector(
    ownerId: string,
    connectorId: string,
  ): Promise<ConnectorCredential[]>;
  abstract findStoredById(
    credentialId: string,
  ): Promise<StoredConnectorCredentialRecord | null>;
  abstract updateSecret(
    credentialId: string,
    encryptedSecret: string,
  ): Promise<void>;
}
