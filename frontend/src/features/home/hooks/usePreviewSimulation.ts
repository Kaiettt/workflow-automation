import { useState, useCallback, useRef } from 'react';
import { useNodesState, useEdgesState } from '@xyflow/react';
import type { Node, Edge } from '@xyflow/react';
import type { ExecutionCanvasNodeData } from '../../workflow/components/canvas/ExecutionCanvasNode';

export interface LogEntry {
  timestamp: string;
  level: 'info' | 'success';
  node: string;
  message: string;
}

export const INITIAL_PREVIEW_NODES: Node<ExecutionCanvasNodeData>[] = [
  {
    id: 'node-1',
    type: 'previewNode',
    position: { x: 20, y: 120 },
    data: {
      label: 'Webhook',
      category: 'Kích hoạt',
      iconType: 'webhook',
      detail: 'POST /v1/orders',
      status: 'idle',
      hasTarget: false,
      hasSource: true,
    },
  },
  {
    id: 'node-2',
    type: 'previewNode',
    position: { x: 250, y: 120 },
    data: {
      label: 'Bộ lọc',
      category: 'Điều kiện',
      iconType: 'filter',
      detail: 'amount >= 50',
      status: 'idle',
      hasTarget: true,
      hasSource: true,
    },
  },
  {
    id: 'node-3',
    type: 'previewNode',
    position: { x: 480, y: 120 },
    data: {
      label: 'PostgreSQL',
      category: 'Hành động',
      iconType: 'database',
      detail: 'INSERT orders',
      status: 'idle',
      hasTarget: true,
      hasSource: true,
    },
  },
  {
    id: 'node-4',
    type: 'previewNode',
    position: { x: 710, y: 120 },
    data: {
      label: 'Gmail',
      category: 'Hành động',
      iconType: 'mail',
      detail: 'sendMail()',
      status: 'idle',
      hasTarget: true,
      hasSource: false,
    },
  },
];

export const INITIAL_PREVIEW_EDGES: Edge[] = [
  { id: 'e1-2', source: 'node-1', target: 'node-2', animated: false, style: { stroke: '#94a3b8', strokeWidth: 2 } },
  { id: 'e2-3', source: 'node-2', target: 'node-3', animated: false, style: { stroke: '#94a3b8', strokeWidth: 2 } },
  { id: 'e3-4', source: 'node-3', target: 'node-4', animated: false, style: { stroke: '#94a3b8', strokeWidth: 2 } },
];

export function usePreviewSimulation() {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<ExecutionCanvasNodeData>>(INITIAL_PREVIEW_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState(INITIAL_PREVIEW_EDGES);
  const [isSimulating, setIsSimulating] = useState(false);
  const [showConsole, setShowConsole] = useState(false);
  const [activeTab, setActiveTab] = useState<'receipt' | 'logs' | 'payload'>('receipt');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearAllTimers = useCallback(() => {
    timerRef.current.forEach((t) => clearTimeout(t));
    timerRef.current = [];
  }, []);

  const addLog = (node: string, message: string, level: 'info' | 'success' = 'info') => {
    const time = new Date().toLocaleTimeString('vi-VN', { hour12: false });
    setLogs((prev) => [...prev, { timestamp: time, level, node, message }]);
  };

  const handleTestRun = useCallback(() => {
    if (isSimulating) return;
    clearAllTimers();
    setIsSimulating(true);
    setShowConsole(true);
    setLogs([]);
    setActiveTab('logs');

    // Reset nodes & edges
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: { ...n.data, status: 'idle', outputSummary: undefined },
      })),
    );
    setEdges((eds) =>
      eds.map((e) => ({ ...e, animated: false, style: { stroke: '#94a3b8', strokeWidth: 2 } })),
    );

    addLog('Hệ thống', 'Đang bắt đầu lượt chạy #run_8f91a2…', 'info');

    // Step 1: Webhook
    const t1 = setTimeout(() => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === 'node-1'
            ? { ...n, data: { ...n.data, status: 'running', outputSummary: 'Đang nhận yêu cầu HTTP POST' } }
            : n,
        ),
      );
      setEdges((eds) =>
        eds.map((e) => (e.id === 'e1-2' ? { ...e, animated: true, style: { stroke: '#6366f1', strokeWidth: 2 } } : e)),
      );
      addLog('Webhook', 'Đã nhận yêu cầu POST /v1/orders từ IP 198.51.100.4', 'info');
      addLog('Webhook', 'Dữ liệu: { orderId: "ORD-9421", amount: 149.00, customer: "alex@acme.inc" }', 'success');
    }, 200);

    // Step 2: Filter
    const t2 = setTimeout(() => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === 'node-1') return { ...n, data: { ...n.data, status: 'success', outputSummary: 'ORD-9421 ($149)' } };
          if (n.id === 'node-2') return { ...n, data: { ...n.data, status: 'running', outputSummary: 'Evaluating...' } };
          return n;
        }),
      );
      setEdges((eds) =>
        eds.map((e) => (e.id === 'e2-3' ? { ...e, animated: true, style: { stroke: '#6366f1', strokeWidth: 2 } } : e)),
      );
      addLog('Bộ lọc', 'Đang kiểm tra điều kiện: payload.amount ($149.00) >= $50.00', 'info');
      addLog('Bộ lọc', 'Điều kiện đúng (chuyển sang bước PostgreSQL)', 'success');
    }, 900);

    // Step 3: PostgreSQL
    const t3 = setTimeout(() => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === 'node-2') return { ...n, data: { ...n.data, status: 'success', outputSummary: 'Điều kiện: Đúng' } };
          if (n.id === 'node-3') return { ...n, data: { ...n.data, status: 'running', outputSummary: 'Đang chạy câu lệnh SQL…' } };
          return n;
        }),
      );
      setEdges((eds) =>
        eds.map((e) => (e.id === 'e3-4' ? { ...e, animated: true, style: { stroke: '#6366f1', strokeWidth: 2 } } : e)),
      );
      addLog('PostgreSQL', 'Truy vấn: INSERT INTO "orders" (id, amount, status) VALUES ($1, $2, $3)', 'info');
      addLog('PostgreSQL', 'Đã thêm 1 dòng vào bảng "orders" trong 8 ms', 'success');
    }, 1700);

    // Step 4: Gmail
    const t4 = setTimeout(() => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === 'node-3') return { ...n, data: { ...n.data, status: 'success', outputSummary: 'Đã thêm (8 ms)' } };
          if (n.id === 'node-4') return { ...n, data: { ...n.data, status: 'running', outputSummary: 'Đang gửi email…' } };
          return n;
        }),
      );
      addLog('Gmail', 'Đang kết nối tới máy chủ SMTP (smtp.gmail.com:587)…', 'info');
      addLog('Gmail', 'Đã gửi email biên nhận đến alex@acme.inc với Message-ID <9a8f2@mail.flowpilot.local>', 'success');
    }, 2500);

    // Finish & switch to receipt view
    const t5 = setTimeout(() => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === 'node-4' ? { ...n, data: { ...n.data, status: 'success', outputSummary: 'Đã gửi cho Alex' } } : n,
        ),
      );
      setIsSimulating(false);
      setActiveTab('receipt');
      addLog('Hệ thống', 'Lượt chạy #run_8f91a2 hoàn tất trong 28 ms (4/4 bước thành công)', 'success');
    }, 3200);

    timerRef.current = [t1, t2, t3, t4, t5];
  }, [isSimulating, clearAllTimers, setNodes, setEdges]);

  const handleReset = useCallback(() => {
    clearAllTimers();
    setIsSimulating(false);
    setShowConsole(false);
    setNodes(INITIAL_PREVIEW_NODES);
    setEdges(INITIAL_PREVIEW_EDGES);
    setLogs([]);
  }, [clearAllTimers, setNodes, setEdges]);

  return {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    isSimulating,
    showConsole,
    setShowConsole,
    activeTab,
    setActiveTab,
    logs,
    handleTestRun,
    handleReset,
  };
}

