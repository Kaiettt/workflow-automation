import { z } from 'zod';
import { google } from 'googleapis';
import { IOnceExecutor } from '../../domain/entities/node-executor';
import {
  ConnectorKeys,
  NodeKeys,
} from '../../domain/constants/execution.constants';
import { Item } from '../../domain/models/item';

import { applySheetsOperation } from './sheets-operations';
const scalar = z.union([z.string(), z.number().finite(), z.boolean()]);
const ConfigSchema = z.object({
  operation: z.enum(['read', 'find', 'append', 'update']).optional(),
  keyColumn: z.string().optional(),
  keyValue: scalar.optional(),
  rowNumber: z.coerce.number().int().min(2).optional(),
  columns: z
    .union([
      z.array(z.object({ name: z.string().min(1), value: scalar })),
      z.record(z.string(), scalar),
    ])
    .optional(),
  outputField: z
    .string()
    .regex(/^[a-zA-Z_][a-zA-Z_0-9]*$/)
    .optional(),
  replaceResult: z.boolean().optional(),
  credential_id: z.string().min(1),
  spreadsheet_id: z.string().min(1),
  sheet_name: z.string().min(1),
});

export type GoogleSheetReadRowsConfig = z.infer<typeof ConfigSchema>;

export interface GoogleSheetsValuesResponse {
  data: {
    values?: unknown[][];
  };
}

const CredentialSchema = z
  .object({
    refresh_token: z.string().min(1),
  })
  .passthrough();

export interface GoogleSheetsClient {
  spreadsheets: {
    values: {
      append?: (
        params: Record<string, unknown>,
        options: { retry: boolean },
      ) => Promise<{ data: { updates?: { updatedRange?: string } } }>;
      batchUpdate?: (
        params: Record<string, unknown>,
        options: { retry: boolean },
      ) => Promise<unknown>;
      get: (params: {
        spreadsheetId: string;
        range: string;
      }) => Promise<GoogleSheetsValuesResponse>;
    };
  };
}

export type SheetsClientFactory = (credential: {
  refresh_token: string;
}) => GoogleSheetsClient;

export class GoogleSheetReadRowsExecutor implements IOnceExecutor<GoogleSheetReadRowsConfig> {
  readonly key = NodeKeys.GOOGLE_SHEET_READ_ROWS;
  readonly runMode = 'once' as const;
  readonly configSchema = ConfigSchema;
  readonly credentialSchema = CredentialSchema;

  constructor(
    private readonly sheetsClientFactory: SheetsClientFactory = (
      credential,
    ) => {
      const auth = new google.auth.OAuth2(
        process.env['google-Client-Id'],
        process.env['google-Client-secret'],
      );
      auth.setCredentials({
        refresh_token: credential.refresh_token,
      });
      return google.sheets({
        version: 'v4',
        auth,
      }) as unknown as GoogleSheetsClient;
    },
  ) {}

  parseConfig(raw: unknown): GoogleSheetReadRowsConfig {
    return this.configSchema.parse(raw);
  }

  expectedConnectorKey(): string {
    return ConnectorKeys.GOOGLE;
  }

  parseCredential(raw: unknown) {
    return this.credentialSchema.parse(raw);
  }

  // The sheet is a source node: it ignores incoming items and emits one item per row.
  resolveEach(raw: Record<string, unknown>) {
    return raw.operation !== undefined && raw.operation !== 'read';
  }
  async execute(params: {
    config: GoogleSheetReadRowsConfig;
    reportProgress?: (progress: Record<string, unknown>) => Promise<void>;
    configs?: GoogleSheetReadRowsConfig[];
    items: Item[];
    credential: unknown;
  }): Promise<Item[]> {
    const googleCredential = this.parseCredential(params.credential);
    if (params.config.operation && params.config.operation !== 'read') {
      return this.executeSheetOperation(params, googleCredential);
    }
    return this.executeRead(params.config, googleCredential);
  }

  private executeSheetOperation(
    params: {
      config: GoogleSheetReadRowsConfig;
      reportProgress?: (progress: Record<string, unknown>) => Promise<void>;
      configs?: GoogleSheetReadRowsConfig[];
      items: Item[];
      credential: unknown;
    },
    googleCredential: { refresh_token: string; scope?: unknown },
  ): Promise<Item[]> {
    return applySheetsOperation(
      this.sheetsClientFactory(googleCredential).spreadsheets.values,
      params.items,
      params.configs ?? params.items.map(() => params.config),
      googleCredential.scope,
      params.reportProgress,
    );
  }

  private async executeRead(
    config: GoogleSheetReadRowsConfig,
    googleCredential: { refresh_token: string },
  ): Promise<Item[]> {
    try {
      const sheets = this.sheetsClientFactory(googleCredential);
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: config.spreadsheet_id,
        range: config.sheet_name,
      });

      return this.mapRowsToItems(response.data.values ?? []);
    } catch (error) {
      throw new Error(redactSheetsError(error));
    }
  }

  private mapRowsToItems(rows: unknown[][]): Item[] {
    if (rows.length === 0) return [];

    const [headerRow, ...dataRows] = rows;
    const headers = headerRow.map((header) => String(header));

    return dataRows.map((row) => ({
      json: Object.fromEntries(
        headers.map((header, index) => [header, row[index] ?? '']),
      ),
    }));
  }
}

function redactSheetsError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : 'Google Sheets read failed';
  return message.replace(
    /(access_token|refresh_token|token|Bearer [A-Za-z0-9._~+/=-]+)/gi,
    '[REDACTED]',
  );
}
