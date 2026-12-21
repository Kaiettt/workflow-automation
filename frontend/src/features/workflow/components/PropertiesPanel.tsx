import { useState, useEffect, useCallback, useMemo } from 'react';
import { useDesignerStore } from '../store/designer.store';
import type { Node } from '@xyflow/react';
import type { NodeTypeDefinition } from '../models/workflow.model';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { nodeCatalogText } from '@/shared/ui/node-catalog-copy';
import {
  dependentKeys,
  getProperties,
  isDuplicateNodeName,
  orderedProperties,
} from '../utils/node-config';
import { ConfigField } from './config-fields/ConfigField';
import { RequiredFieldContext } from './config-fields/field-required';
import { WebhookUrlField } from './config-fields/WebhookUrlField';
import { TestEventPanel } from './TestEventPanel';
import { credentialService } from '../services/credential.service';
import { triggerService } from '../services/trigger.service';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { NodeOutputInspector } from './NodeOutputInspector';
import { NodeGuideDialog } from './NodeGuideDialog';
import { HelpCircle } from 'lucide-react';

interface PropertiesPanelProps {
  workflowId: string;
  nodes: Node[];
  onNodeDataChange: (nodeId: string, data: Record<string, unknown>) => void;
  onDeleteNode: (nodeId: string) => void;
}

const PANEL_CLASS =
  'w-80 bg-white border-l border-gray-200 h-full shadow-sm z-10 flex flex-col';

export function PropertiesPanel({
  workflowId,
  nodes,
  onNodeDataChange,
  onDeleteNode,
}: PropertiesPanelProps) {
  const selectedNodeId = useDesignerStore((state) => state.selectedNodeId);
  const nodeTypes = useDesignerStore((state) => state.nodeTypes);
  const isSaving = useDesignerStore((state) => state.isSaving);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const nodeType = selectedNode ? nodeTypes.find((t) => t.key === selectedNode.data?.key) : null;

  if (!selectedNode || !nodeType) {
    return (
      <aside className={`${PANEL_CLASS} p-4`}>
        <div className="text-gray-500 text-sm italic text-center mt-10">
          Chọn một bước để xem thuộc tính.
        </div>
      </aside>
    );
  }

  return (
    <SelectedNodeProperties
      key={selectedNode.id}
      workflowId={workflowId}
      nodes={nodes}
      selectedNode={selectedNode}
      nodeType={nodeType}
      isSaving={isSaving}
      onNodeDataChange={onNodeDataChange}
      onDeleteNode={onDeleteNode}
    />
  );
}

interface SelectedNodePropertiesProps {
  workflowId: string;
  nodes: Node[];
  selectedNode: Node;
  nodeType: NodeTypeDefinition;
  isSaving: boolean;
  onNodeDataChange: (nodeId: string, data: Record<string, unknown>) => void;
  onDeleteNode: (nodeId: string) => void;
}

function SelectedNodeProperties({
  workflowId,
  nodes,
  selectedNode,
  nodeType,
  isSaving,
  onNodeDataChange,
  onDeleteNode,
}: SelectedNodePropertiesProps) {
  // Stable between renders so the OAuth message listener is not re-attached each time.
  const properties = useMemo(() => getProperties(nodeType.configSchema), [nodeType]);

  const [localConfig, setLocalConfig] = useState<Record<string, unknown>>(
    () => (selectedNode.data?.config as Record<string, unknown>) || {},
  );
  const sheets = nodeType.key === 'integration.google_sheet.readRows';
  const writing = sheets && ['append', 'update'].includes(String(localConfig.operation));
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [oauthConnecting, setOauthConnecting] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  // `undefined` removes the key. Fields that depend on this one (a credential
  // picked for a provider) are cleared, as their old value no longer applies.
  const handleConfigChange = useCallback(
    (key: string, value: unknown) => {
      const newConfig = { ...localConfig };
      if (value === undefined) delete newConfig[key];
      else newConfig[key] = value;
      if (value !== localConfig[key]) {
        for (const dependent of dependentKeys(nodeType.configSchema, key)) {
          delete newConfig[dependent];
        }
      }
      if (sheets && key === 'operation' && value !== localConfig.operation) {
        for (const name of ['keyColumn', 'keyValue', 'columns', 'rowNumber', 'replaceResult']) delete newConfig[name];
      }
      if (nodeType.key === 'control.wait' && key === 'mode') {
        delete newConfig[value === 'until' ? 'durationSeconds' : 'until'];
      }
      setLocalConfig(newConfig);
      onNodeDataChange(selectedNode.id, { ...selectedNode.data, config: newConfig });
    },
    [selectedNode, localConfig, nodeType, onNodeDataChange, sheets],
  );

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'oauth-success') {
        const currentKey = Object.keys(properties).find(
          (k) => properties[k]['x-connectorKey'] && properties[k]['x-credentialInput'] !== 'form',
        );
        if (currentKey && event.data.credentialId) {
          handleConfigChange(currentKey, event.data.credentialId);
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [properties, handleConfigChange]);

  const nodeName = String(selectedNode.data?.name ?? '');
  const nameIsDuplicate = isDuplicateNodeName(nodes, selectedNode.id, nodeName);

  const handleConnect = async () => {
    if (oauthConnecting) return;
    setOauthError(null);
    setOauthConnecting(true);
    try {
      const url = await credentialService.getGoogleOAuthUrl(writing);
      if (url) {
        window.open(url, 'OAuth', 'width=500,height=600');
      }
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } }; message?: string };
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Không khởi tạo được kết nối OAuth';
      setOauthError(message);
      console.error('Failed to initiate OAuth', e);
    } finally {
      setOauthConnecting(false);
    }
  };

  const operation = localConfig.operation ?? 'read';
  const isLookup = operation === 'find' || operation === 'update';
  const missing = sheets ? [
    ...(isLookup ? ['keyColumn', 'keyValue'] : []),
    ...(operation === 'update' ? ['rowNumber'] : []),
    ...(writing ? ['columns'] : []),
  ].filter((key) => {
    const value = localConfig[key];
    return value == null || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length);
  }) : [];
  const fields = orderedProperties(nodeType.configSchema).filter(
    ([key]) => key !== 'input_schema' && key !== 'output_schema',
  );
  // Trigger nodes of integration packages receive events from outside.
  const webhook = triggerService.webhookHint(nodeType.configSchema);
  const required = nodeType.configSchema?.required;
  const needsCredential = Array.isArray(required) && required.includes('credential_id');

  return (
    <aside className={PANEL_CLASS}>
      {writing && <p className="bg-amber-50 p-3 text-sm text-amber-900">Cần quyền ghi Google Sheets. Nếu kết nối chỉ có quyền đọc, hãy kết nối lại. Sau bước Tìm hàng, chọn thay kết quả cũ hoặc đổi tên trường kết quả.</p>}
      {nodeType.isExecutionAllowed === false && (
        <p role="status" className="bg-amber-50 p-3 text-sm text-amber-900">
          Loại bước này đã bị tạm ngưng thực thi. Bạn vẫn có thể chỉnh sửa cấu hình.
        </p>
      )}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="text-xs font-semibold text-primary uppercase tracking-wider truncate">
              {nodeCatalogText(nodeType.displayName)}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-foreground shrink-0"
              onClick={() => setGuideOpen(true)}
              aria-label={`Xem hướng dẫn sử dụng ${nodeCatalogText(nodeType.displayName)}`}
            >
              <HelpCircle className="h-3.5 w-3.5 mr-1" />
              Hướng dẫn
            </Button>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground uppercase shrink-0">
            {nodeCatalogText(nodeType.category.toLowerCase())}
          </span>
        </div>
        {nodeType.description && (
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2" title={nodeCatalogText(nodeType.description)}>
            {nodeCatalogText(nodeType.description)}
          </p>
        )}
        <Label htmlFor="node-name" className="mt-2 mb-1.5">
          Tên
        </Label>
        <Input
          id="node-name"
          value={nodeName}
          onChange={(e) =>
            onNodeDataChange(selectedNode.id, { ...selectedNode.data, name: e.target.value })
          }
          aria-invalid={nameIsDuplicate}
        />
        {nameIsDuplicate && (
          <p className="text-xs text-amber-600 mt-1.5">
            Một bước khác đã dùng tên này nên {'$node["' + nodeName + '"]'} không xác định được bước cần tham chiếu. Hãy đổi tên một trong hai bước.
          </p>
        )}
      </div>

      <Tabs defaultValue="config" className="min-h-0 flex-1 p-3">
        <TabsList aria-label="Thuộc tính bước">
          <TabsTrigger value="config">Cấu hình</TabsTrigger>
          <TabsTrigger value="output">Đầu ra và dữ liệu chi tiết</TabsTrigger>
        </TabsList>
        <TabsContent value="config" className="mt-3 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-1">
          {webhook?.scope === 'node' && (
            <WebhookUrlField workflowId={workflowId} nodeId={selectedNode.id} />
          )}
          {fields.length === 0 && !webhook ? (
            <div className="text-sm text-gray-500 italic">Bước này không cần cấu hình.</div>
          ) : (
            fields.map(([key, schema]) => (
              <div key={key} className="contents">
                <RequiredFieldContext value={Array.isArray(required) && required.includes(key)}>
                  <ConfigField
                    nodeKey={nodeType.key}
                    fieldKey={key}
                    schema={schema}
                    config={sheets ? { operation: 'read', ...localConfig } : localConfig}
                    needsCredential={needsCredential}
                    onChange={handleConfigChange}
                    onConnectOAuth={() => void handleConnect()}
                    oauthConnecting={oauthConnecting}
                    oauthError={oauthError}
                  />
                </RequiredFieldContext>
                {missing.includes(key) && <p className="text-xs text-amber-700">{String(schema.title ?? key)} là trường bắt buộc.</p>}
              </div>
            ))
          )}
          {webhook && (
            <TestEventPanel
              key={selectedNode.id}
              workflowId={workflowId}
              nodeId={selectedNode.id}
              draftSaving={isSaving}
            />
          )}
        </TabsContent>
        <TabsContent value="output" className="mt-3 min-h-0 flex-1 overflow-y-auto p-1">
          <NodeOutputInspector config={localConfig} nodeKey={nodeType.key} nodeName={nodeName} />
        </TabsContent>
      </Tabs>

      <div className="p-4 border-t border-gray-200">
        <Button
          type="button"
          variant="destructive"
          className="w-full"
          onClick={() => onDeleteNode(selectedNode.id)}
        >
          Xóa bước
        </Button>
      </div>

      <NodeGuideDialog
        open={guideOpen}
        onOpenChange={setGuideOpen}
        nodeKey={nodeType.key}
        displayName={nodeCatalogText(nodeType.displayName)}
        description={nodeType.description ? nodeCatalogText(nodeType.description) : undefined}
      />
    </aside>
  );
}
