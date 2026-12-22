import { useState } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { nodeCatalogText } from '@/shared/ui/node-catalog-copy';
import { useDesignerStore } from '../store/designer.store';
import { useConnectors } from '../hooks/useCredentials';
import { isNodeConnectorDisabled } from '../utils/connector-status.util';
import { NodeIcon } from './nodes/NodeIcon';

const CATEGORY_ORDER = ['TRIGGER', 'LOGIC', 'DATA_PROCESSING', 'INTEGRATION', 'AI'] as const;

const CATEGORY_LABELS: Record<string, string> = {
  TRIGGER: 'Kích hoạt',
  LOGIC: 'Điều kiện',
  DATA_PROCESSING: 'Dữ liệu',
  INTEGRATION: 'Tích hợp',
  AI: 'AI',
};

export function Sidebar() {
  const nodeTypes = useDesignerStore((state) => state.nodeTypes);
  const { data: connectors = [] } = useConnectors();
  const [query, setQuery] = useState('');
  const search = query.trim().toLocaleLowerCase('vi');

  const onDragStart = (event: React.DragEvent, nodeType: string, nodeName: string, nodeKey: string) => {
    event.dataTransfer.setData('application/reactflow/type', nodeType);
    event.dataTransfer.setData('application/reactflow/name', nodeName);
    event.dataTransfer.setData('application/reactflow/key', nodeKey);
    event.dataTransfer.effectAllowed = 'move';
  };

  const groups = CATEGORY_ORDER.map((category) => ({
    category,
    nodes: nodeTypes.filter(
      (node) => {
        const description = node.description ?? '';
        const terms = [CATEGORY_LABELS[category], category, node.displayName, description, nodeCatalogText(node.displayName), nodeCatalogText(description)];
        return node.isCatalogVisible !== false && node.category === category &&
          terms.some((term) => term.toLocaleLowerCase('vi').includes(search));
      },
    ),
  })).filter((group) => group.nodes.length > 0);

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-full shadow-sm z-10">
      <div className="space-y-3 border-b border-gray-200 p-4">
        <p className="font-semibold text-gray-700">Các bước</p>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-gray-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm bước"
            aria-label="Tìm bước"
            className="pl-8"
          />
        </div>
      </div>
      <div className="p-4 flex flex-col gap-4 overflow-y-auto flex-1">
        {groups.length === 0 && (
          <p className="text-sm text-gray-500">Không tìm thấy bước nào khớp với “{query}”.</p>
        )}
        {groups.map(({ category, nodes }) => (
          <section key={category} className="flex flex-col gap-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
              {CATEGORY_LABELS[category]}
            </h3>
            {nodes.map((node) => {
              const isDisabled = isNodeConnectorDisabled(node, connectors);
              return (
                <div
                  key={node.key}
                  className="p-2.5 border border-gray-200 rounded-lg cursor-grab active:cursor-grabbing hover:border-gray-300 hover:bg-gray-50 hover:shadow-sm transition-all text-sm flex items-center gap-3 bg-white"
                  onDragStart={(event) =>
                    onDragStart(
                      event,
                      node.category === 'TRIGGER' ? 'triggerNode' : 'actionNode',
                      node.displayName,
                      node.key,
                    )
                  }
                  draggable
                  title={
                    isDisabled
                      ? 'Quản trị viên đã tắt quyền thêm thông tin xác thực'
                      : undefined
                  }
                >
                  <NodeIcon icon={node.icon} name={node.displayName} color={node.color || '#6b7280'} />
                  <span className="min-w-0 font-medium leading-tight text-gray-700">{nodeCatalogText(node.displayName)}</span>
                  {node.isExecutionAllowed === false && <Badge variant="destructive">Đã tắt thực thi</Badge>}
                  {isDisabled && (
                    <Badge
                      variant="outline"
                      className="ml-auto text-[10px] text-amber-700 bg-amber-50 border-amber-300 font-normal shrink-0"
                    >
                      Đã tắt
                    </Badge>
                  )}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </aside>
  );
}
