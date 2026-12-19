import { nodeCatalogText } from '@/shared/ui/node-catalog-copy';
import { statusText } from '@/shared/ui/status-copy';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QueryFeedback } from "../QueryFeedback";
import { useAdminNodeType } from "../../hooks/useAdminNodeTypes";

export function NodeTypeDetailCard({
  nodeKey,
  onClose,
}: {
  nodeKey: string;
  onClose: () => void;
}) {
  const query = useAdminNodeType(nodeKey);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-screen overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {query.data ? nodeCatalogText(query.data.displayName) : "Chi tiết loại bước"}
          </DialogTitle>
          <DialogDescription>{nodeKey}</DialogDescription>
        </DialogHeader>
        <QueryFeedback
          pending={query.isLoading}
          error={query.isError}
          loadingText="Đang tải chi tiết…"
          errorText="Không tải được thông tin loại bước."
          onRetry={() => {
            void query.refetch();
          }}
        />
        {query.data && !query.isError && (
          <div className="space-y-5">
            <p className="text-sm">
              {query.data.publishedWorkflowCount} quy trình đã phát hành ·{" "}
              {query.data.draftWorkflowCount} quy trình nháp
            </p>
            <section className="space-y-2">
              <h2 className="font-semibold">Quy trình đang sử dụng</h2>
              <p className="text-xs text-muted-foreground">
                Hiển thị tối đa 10 quy trình đang dùng loại bước này, ưu tiên các quy trình cập nhật gần nhất.
              </p>
              {query.data.workflows.length ? (
                <ul className="space-y-2">
                  {query.data.workflows.map((workflow) => (
                    <li
                      key={workflow.id}
                      className="rounded-md border p-3 text-sm"
                    >
                      <p className="font-medium">{workflow.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {workflow.ownerEmail} · {statusText(workflow.status)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Chưa có quy trình sử dụng.
                </p>
              )}
            </section>
            {[
              ["Cấu hình", query.data.configSchema],
              ["Đầu vào", query.data.inputSchema],
              ["Đầu ra", query.data.outputSchema],
            ].map(([label, schema]) => (
              <details key={String(label)} className="rounded-md border p-3">
                <summary className="cursor-pointer text-sm font-medium">
                  Lược đồ {String(label)}
                </summary>
                <pre className="mt-3 max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs">
                  {JSON.stringify(schema, null, 2)}
                </pre>
              </details>
            ))}
          </div>
        )}
        <Button variant="outline" onClick={onClose}>
          Đóng
        </Button>
      </DialogContent>
    </Dialog>
  );
}
