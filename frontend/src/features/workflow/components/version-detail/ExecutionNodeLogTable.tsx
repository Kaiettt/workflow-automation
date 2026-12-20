import React, { useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronRight, CheckCircle2, Clock3, Loader2, XCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { NodeLogRecord } from '../../types/execution.types';
import { statusText } from '@/shared/ui/status-copy';
import { countItems } from '../../utils/node-config';
import {
  formatNodeExecutionDuration,
  getExecutionNodeViewStatus,
} from '../../utils/execution-view.util';
import { NodeLogDetailAccordion } from './NodeLogDetailAccordion';

const STATUS_APPEARANCE: Record<
  ReturnType<typeof getExecutionNodeViewStatus>,
  { icon?: LucideIcon; color: string }
> = {
  running: { icon: Loader2, color: 'border-indigo-500/40 text-indigo-600 dark:text-indigo-400' },
  success: { icon: CheckCircle2, color: 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400' },
  failed: { icon: XCircle, color: '' },
  skipped: { color: 'text-muted-foreground' },
  timeout: { icon: Clock3, color: 'border-amber-500/40 text-amber-700 dark:text-amber-400' },
  unknown: { color: 'text-muted-foreground' },
};

interface ExecutionNodeLogTableProps {
  nodeLogs?: NodeLogRecord[];
}

export const ExecutionNodeLogTable: React.FC<ExecutionNodeLogTableProps> = ({
  nodeLogs = [],
}) => {
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});

  const toggleExpandNode = (nodeId: string) => {
    setExpandedNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">Nhật ký chạy từng bước</CardTitle>
            <CardDescription>
              Xem đầu vào, đầu ra và lỗi của từng bước trong lượt chạy này.
            </CardDescription>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            {nodeLogs.length} bước đã chạy
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12"></TableHead>
              <TableHead>Bước</TableHead>
              <TableHead>Loại bước</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Thời lượng</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {nodeLogs.length > 0 ? (
              nodeLogs.map((log, index) => {
                const isExpanded = !!expandedNodes[log.nodeId];
                const status = getExecutionNodeViewStatus(log.status);
                const { icon: StatusIcon, color } = STATUS_APPEARANCE[status];

                return (
                  <React.Fragment key={log.id || log.nodeId}>
                    <TableRow
                      className="cursor-pointer hover:bg-muted/30 transition-colors"
                      onClick={() => toggleExpandNode(log.nodeId)}
                      data-testid={`node-log-row-${log.nodeId}`}
                    >
                      <TableCell className="text-center p-2">
                        {isExpanded ? (
                          <ChevronDown className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="size-4 text-muted-foreground" />
                        )}
                      </TableCell>

                      <TableCell className="font-medium text-sm">
                        <div className="flex items-center gap-2">
                          <span className="flex size-5 items-center justify-center rounded-full bg-muted font-mono text-[10px] text-muted-foreground">
                            {index + 1}
                          </span>
                          <span>{log.nodeId}</span>
                        </div>
                        {countItems(log.input) !== null && (
                          <div className="mt-0.5 ml-7 text-[11px] font-normal text-muted-foreground">
                            {countItems(log.input)} đầu vào
                            {countItems(log.output) !== null &&
                              ` → ${countItems(log.output)} đầu ra`}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {log.nodeKey}
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant={status === 'failed' ? 'destructive' : 'outline'}
                          className={`gap-1 text-[11px] ${color}`}
                        >
                          {StatusIcon && (
                            <StatusIcon
                              aria-hidden="true"
                              className={status === 'running' ? 'size-3 animate-spin' : 'size-3'}
                            />
                          )}
                          <span>{statusText(log.status)}</span>
                        </Badge>
                      </TableCell>

                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {formatNodeExecutionDuration(log.durationMs) ?? '—'}
                      </TableCell>
                    </TableRow>

                    {/* Expanded Log Detail */}
                    {isExpanded && (
                      <TableRow className="bg-muted/10">
                        <TableCell colSpan={5} className="p-0">
                          <NodeLogDetailAccordion
                            errorMessage={log.errorMessage}
                            input={log.input}
                            output={log.output}
                          />
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="py-6 text-center text-muted-foreground text-xs">
                  Chưa ghi nhận nhật ký bước nào.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};

