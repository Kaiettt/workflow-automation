import {
  PrismaClient,
  UserRole,
  ConnectorAuthType,
  NodeCategory,
} from '@prisma/client';
import {
  AGGREGATE_CONFIG_SCHEMA,
  API_KEY_CONNECTOR_CONFIG_SCHEMA,
  FILTER_CONFIG_SCHEMA,
  CHAT_MEMORY_CONFIG_SCHEMA,
  IF_CONFIG_SCHEMA,
  SWITCH_CONFIG_SCHEMA,
  SET_CONFIG_SCHEMA,
  GMAIL_SEND_CONFIG_SCHEMA,
  GOOGLE_SHEET_READ_ROWS_CONFIG_SCHEMA,
  LLM_GENERATE_CONFIG_SCHEMA,
  MANUAL_TRIGGER_CONFIG_SCHEMA,
  SCHEDULE_TRIGGER_CONFIG_SCHEMA,
} from './mvp-node-schemas';

export async function seedMvp(prisma: PrismaClient) {
  // Define constants for UUIDs used in sample-data
  const userId = '11111111-1111-1111-1111-111111111111';
  const googleConnectorId = '22222222-2222-2222-2222-222222222221';

  // 1. Seed User
  console.log('Seeding User...');
  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: {
      id: userId,
      email: 'kiet@flowpilot.local',
      passwordHash:
        '$2b$10$qhBGHlAqCdvFzfzIJU5E6uE47odBXUD2pAFD50a6TY85o59vD6mTm', // Dummy hash
      name: 'Kiet Nguyen',
      role: UserRole.CLIENT,
      isActive: true,
    },
  });

  // 2. Seed Connector (catalog data: kept in sync on every run)
  console.log('Seeding Connector...');
  const googleConnector = {
    key: 'google',
    name: 'Google',
    authType: ConnectorAuthType.OAUTH2,
    configSchema: {
      type: 'object',
      properties: {
        client_id: { type: 'string' },
      },
    },
    isActive: true,
  };
  await prisma.connector.upsert({
    where: { id: googleConnectorId },
    update: googleConnector,
    create: { id: googleConnectorId, ...googleConnector },
  });

  // LLM vendors: the user brings an API key (stored encrypted as a credential).
  const llmConnectors = [
    {
      id: '22222222-2222-2222-2222-222222222222',
      key: 'anthropic',
      name: 'Anthropic',
    },
    {
      id: '22222222-2222-2222-2222-222222222223',
      key: 'openai',
      name: 'OpenAI',
    },
    {
      id: '22222222-2222-2222-2222-222222222224',
      key: 'gemini',
      name: 'Google Gemini',
    },
  ];
  for (const { id, ...llmConnector } of llmConnectors) {
    const data = {
      ...llmConnector,
      authType: ConnectorAuthType.API_KEY,
      configSchema: API_KEY_CONNECTOR_CONFIG_SCHEMA,
      isActive: true,
    };
    await prisma.connector.upsert({
      where: { key: llmConnector.key },
      update: data,
      create: { id, ...data },
    });
  }

  // 3. Seed Node Type Definitions (catalog data: kept in sync on every run,
  // otherwise databases seeded earlier would keep an outdated config_schema)
  console.log('Seeding Node Type Definitions...');

  const nodeTypes = [
    {
      id: '44444444-4444-4444-4444-444444444441',
      key: 'trigger.manual',
      displayName: 'Manual Trigger',
      icon: 'play',
      color: '#6B7280',
      category: NodeCategory.TRIGGER,
      description: 'Manually start a workflow',
      configSchema: MANUAL_TRIGGER_CONFIG_SCHEMA,
      connectorId: null,
    },
    {
      id: '44444444-4444-4444-4444-444444444450',
      key: 'trigger.schedule',
      displayName: 'Schedule Trigger',
      icon: 'clock',
      color: '#F59E0B',
      category: NodeCategory.TRIGGER,
      description: 'Run a workflow on a recurring interval or cron schedule',
      configSchema: SCHEDULE_TRIGGER_CONFIG_SCHEMA,
      connectorId: null,
    },
    {
      id: '44444444-4444-4444-4444-444444444442',
      key: 'integration.google_sheet.readRows',
      displayName: 'Read Google Sheet Rows',
      icon: 'https://upload.wikimedia.org/wikipedia/commons/3/30/Google_Sheets_logo_%282014-2020%29.svg',
      color: '#34A853',
      category: NodeCategory.INTEGRATION,
      description: 'Read rows from a Google Sheet',
      configSchema: GOOGLE_SHEET_READ_ROWS_CONFIG_SCHEMA,
      connectorId: googleConnectorId,
    },
    {
      id: '44444444-4444-4444-4444-444444444443',
      key: 'logic.filter',
      displayName: 'Filter',
      icon: 'filter',
      color: '#8B5CF6',
      category: NodeCategory.LOGIC,
      description: 'Filter items based on a condition',
      configSchema: FILTER_CONFIG_SCHEMA,
      connectorId: null,
    },
    {
      id: '44444444-4444-4444-4444-44444444444c',
      key: 'logic.if',
      displayName: 'IF',
      icon: 'git-branch',
      color: '#8B5CF6',
      category: NodeCategory.LOGIC,
      description: 'Send items down the true or false branch',
      configSchema: IF_CONFIG_SCHEMA,
      connectorId: null,
    },
    {
      id: '44444444-4444-4444-4444-44444444444d',
      key: 'logic.switch',
      displayName: 'Switch',
      icon: 'split',
      color: '#8B5CF6',
      category: NodeCategory.LOGIC,
      description: 'Send items down a different branch for each rule',
      configSchema: SWITCH_CONFIG_SCHEMA,
      connectorId: null,
    },
    {
      id: '44444444-4444-4444-4444-44444444444e',
      key: 'data.set',
      displayName: 'Edit Fields',
      icon: 'pencil',
      color: '#F59E0B',
      category: NodeCategory.DATA_PROCESSING,
      description: 'Add or change fields on every item',
      configSchema: SET_CONFIG_SCHEMA,
      connectorId: null,
    },
    {
      id: '44444444-4444-4444-4444-44444444444f',
      key: 'memory.chat',
      displayName: 'Chat Memory',
      icon: 'brain',
      color: '#14B8A6',
      category: NodeCategory.DATA_PROCESSING,
      description: 'Load, save or forget the recent messages of a conversation',
      configSchema: CHAT_MEMORY_CONFIG_SCHEMA,
      connectorId: null,
    },
    {
      id: '44444444-4444-4444-4444-444444444444',
      key: 'integration.gmail.send',
      displayName: 'Send Gmail',
      icon: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRUXfUL28oZ5EfH8SYzjwtutOTCD9iQrU8rszuNXKtawg&s=10',
      color: '#EA4335',
      category: NodeCategory.INTEGRATION,
      description: 'Send an email using Gmail',
      configSchema: GMAIL_SEND_CONFIG_SCHEMA,
      connectorId: googleConnectorId,
    },
    {
      id: '44444444-4444-4444-4444-444444444445',
      key: 'data.aggregate',
      displayName: 'Aggregate',
      icon: 'layers',
      color: '#F59E0B',
      category: NodeCategory.DATA_PROCESSING,
      description: 'Combine all items into a single item',
      configSchema: AGGREGATE_CONFIG_SCHEMA,
      connectorId: null,
    },
    {
      id: '44444444-4444-4444-4444-444444444446',
      key: 'ai.llm.generate',
      displayName: 'LLM',
      icon: 'sparkles',
      color: '#0EA5E9',
      category: NodeCategory.AI,
      description: 'Send a prompt to a language model and get its answer',
      configSchema: LLM_GENERATE_CONFIG_SCHEMA,
      // Not tied to one connector: the provider is chosen on the node.
      connectorId: null,
    },
  ];

  // Node types of integration packages (webhook, messenger…) are written by
  // PackageCatalogSync when the server starts. Superseded designs are kept for
  // old drafts but hidden from the palette.
  await prisma.nodeTypeDefinition.updateMany({
    where: {
      key: {
        in: [
          'trigger.webhook',
          'trigger.messenger.message',
          'integration.messenger.send',
          'trigger.app',
          'chat.reply',
        ],
      },
    },
    data: { isActive: false },
  });
  // Replaced by the facebookMessengerOAuth2 credential type.
  await prisma.connector.updateMany({
    where: { key: 'messenger' },
    data: { isActive: false },
  });

  for (const { id, ...nodeType } of nodeTypes) {
    const data = {
      ...nodeType,
      inputSchema: { type: 'object' },
      outputSchema: { type: 'object' },
      isActive: true,
    };
    await prisma.nodeTypeDefinition.upsert({
      where: { key: nodeType.key },
      update: data,
      create: { id, ...data },
    });
  }

  console.log('Seeded MVP catalogs successfully!');
}
