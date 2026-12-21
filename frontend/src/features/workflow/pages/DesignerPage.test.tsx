import type { Node, Viewport } from '@xyflow/react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkflowPublishValidationError } from '../models/workflow-validation.model';
import { useDesignerStore } from '../store/designer.store';

const mockWorkflowService = vi.hoisted(() => ({
    getDraft: vi.fn(),
    getNodeTypes: vi.fn(),
    saveDraft: vi.fn(),
    publishWorkflow: vi.fn(),
}));

vi.mock('../services/workflow.service', () => ({
    workflowService: mockWorkflowService,
}));

vi.mock('../api/workflow.api', () => ({
    workflowApi: { getNodeMetadata: vi.fn().mockResolvedValue([]) },
}));

vi.mock('../components/DesignerLayout', () => ({
    DesignerLayout: ({
        nodes,
        setNodes,
        onPublish,
        viewport,
        onBack,
        saveFailed,
    }: {
        nodes: Array<Node & { className?: string }>;
        setNodes: React.Dispatch<React.SetStateAction<Node[]>>;
        onPublish: () => void;
        viewport?: Viewport;
        onBack: () => void;
        saveFailed: boolean;
    }) => (
        <>
            <button type="button" onClick={() => void onPublish()}>
                Publish
            </button>
            <button type="button" onClick={onBack}>Back</button>
            {saveFailed && <p role="alert">Không lưu được bản nháp.</p>}
            <button
                type="button"
                onClick={() =>
                    setNodes((prev) => [
                        ...prev,
                        {
                            id: `node-${prev.length + 1}`,
                            type: 'custom',
                            position: { x: 100, y: 100 },
                            data: { name: `Node ${prev.length + 1}` },
                        },
                    ])
                }
            >
                Add Node
            </button>
            <output data-testid="designer-nodes">
                {JSON.stringify(
                    nodes.map(({ id, className }) => ({ id, className })),
                )}
            </output>
            <output data-testid="designer-viewport">{JSON.stringify(viewport)}</output>
        </>
    ),
}));

const restoredViewport = { x: 70, y: 30, zoom: 1.5 };
vi.mock('../components/VersionHistoryDialog', () => ({
    VersionHistoryDialog: ({ onRestoreSuccess }: { onRestoreSuccess: (definition: unknown) => void }) => (
        <button type="button" onClick={() => onRestoreSuccess({ nodes: [], edges: [], viewport: restoredViewport })}>
            Restore version
        </button>
    ),
}));

import { DesignerPage } from './DesignerPage';

interface RenderedNode {
    id: string;
    className?: string;
}

describe('DesignerPage publish validation', () => {
    // No vitest globals here, so Testing Library does not unmount by itself.
    afterEach(cleanup);

    beforeEach(() => {
        vi.clearAllMocks();
        useDesignerStore.getState().setSelectedNodeId(null);
        mockWorkflowService.getDraft.mockResolvedValue({
            definition: {
                nodes: [
                    {
                        id: 'action-1',
                        type: 'integration.gmail.send',
                        position: { x: 0, y: 0 },
                        data: { name: 'Send Gmail', key: 'integration.gmail.send', config: {} },
                    },
                ],
                edges: [],
            },
        });
        mockWorkflowService.getNodeTypes.mockResolvedValue([]);
        mockWorkflowService.saveDraft.mockReset().mockResolvedValue(undefined);
        mockWorkflowService.publishWorkflow.mockRejectedValue(
            new WorkflowPublishValidationError('Workflow validation failed.', [
                {
                    code: 'REQUIRED_FIELD_MISSING',
                    severity: 'error',
                    message: 'Required field "body" is missing for Send Gmail.',
                    nodeId: 'action-1',
                    field: 'body',
                },
            ]),
        );
    });

    const renderPage = (onBack?: () => void) =>
        render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter>
                    <DesignerPage workflowId="workflow-1" onBack={onBack} />
                </MemoryRouter>
            </QueryClientProvider>,
        );

    it('keeps the draft on the canvas and does not publish when saving fails (AC-112)', async () => {
        mockWorkflowService.saveDraft.mockRejectedValueOnce(new Error('offline'));
        renderPage();
        await screen.findByTestId('designer-nodes');
        fireEvent.click(screen.getByRole('button', { name: 'Add Node' }));
        fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
        expect(await screen.findByText(/Không lưu được bản nháp/)).toBeTruthy();
        expect(mockWorkflowService.publishWorkflow).not.toHaveBeenCalled();
        expect(screen.getByTestId('designer-nodes').textContent).toContain('node-2');
    });

    it('flushes the debounced draft before leaving the designer (AC-113)', async () => {
        const onBack = vi.fn();
        let finishSave!: () => void;
        mockWorkflowService.saveDraft.mockImplementationOnce(() => new Promise<void>((resolve) => { finishSave = resolve; }));
        renderPage(onBack);
        await screen.findByTestId('designer-nodes');
        fireEvent.click(screen.getByRole('button', { name: 'Add Node' }));
        fireEvent.click(screen.getByRole('button', { name: 'Back' }));
        expect(onBack).not.toHaveBeenCalled();
        await waitFor(() => expect(mockWorkflowService.saveDraft).toHaveBeenCalledTimes(1));
        finishSave();
        await waitFor(() => expect(onBack).toHaveBeenCalledTimes(1));
    });

    it('stays on the canvas when saving before leaving fails (AC-113)', async () => {
        const onBack = vi.fn();
        mockWorkflowService.saveDraft.mockRejectedValueOnce(new Error('offline'));
        renderPage(onBack);
        await screen.findByTestId('designer-nodes');
        fireEvent.click(screen.getByRole('button', { name: 'Add Node' }));
        fireEvent.click(screen.getByRole('button', { name: 'Back' }));
        expect(await screen.findByText(/Không lưu được bản nháp/)).toBeTruthy();
        expect(onBack).not.toHaveBeenCalled();
        expect(screen.getByTestId('designer-nodes').textContent).toContain('node-2');
        fireEvent.click(screen.getByRole('button', { name: 'Back' }));
        await waitFor(() => expect(onBack).toHaveBeenCalledTimes(1));
    });

    it('hydrates the canvas with the viewport from the saved draft (AC-106)', async () => {
        const viewport = { x: -15, y: 32, zoom: 2 };
        mockWorkflowService.getDraft.mockResolvedValue({
            definition: { nodes: [], edges: [], viewport },
        });
        renderPage();
        expect((await screen.findByTestId('designer-viewport')).textContent).toBe(JSON.stringify(viewport));
        fireEvent.click(screen.getByRole('button', { name: 'Restore version' }));
        expect(screen.getByTestId('designer-viewport').textContent).toBe(JSON.stringify(restoredViewport));
    });

    it('shows the publish issue, highlights its node, and focuses its properties', async () => {
        renderPage();

        fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toContain('Send Gmail');
        expect(alert.textContent).toContain('Bắt buộc nhập Nội dung');

        const renderedNodes = JSON.parse(
            screen.getByTestId('designer-nodes').textContent ?? '[]',
        ) as RenderedNode[];
        expect(renderedNodes[0]?.className).toContain(
            'workflow-validation-error',
        );

        fireEvent.click(screen.getByRole('button', { name: 'Đi đến bước action-1' }));
        expect(useDesignerStore.getState().selectedNodeId).toBe('action-1');
    });

    it('says when publishing turned an active workflow off', async () => {
        mockWorkflowService.publishWorkflow.mockResolvedValue({
            versionId: 'v2',
            versionNumber: 2,
            activation: {
                active: false,
                versionId: null,
                error: '"Messenger Trigger": the selected credential no longer exists.',
            },
        });
        renderPage();

        fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toContain('Đã phát hành phiên bản 2 nhưng quy trình đã bị tắt');
        expect(alert.textContent).toContain('“Messenger Trigger”: thông tin xác thực đã chọn không còn tồn tại');
    });

    it('says when the new version could not listen and the previous one keeps answering', async () => {
        mockWorkflowService.publishWorkflow.mockResolvedValue({
            versionId: 'v2',
            versionNumber: 2,
            activation: {
                active: true,
                versionId: 'v1',
                error: '"Messenger Trigger": the selected credential no longer exists.',
            },
        });
        renderPage();

        fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toContain('Đã phát hành phiên bản 2 nhưng chưa thể nhận sự kiện');
        expect(alert.textContent).toContain('Phiên bản trước vẫn tiếp tục xử lý sự kiện');
    });

    it('keeps newly added nodes when slow auto-save completes without overwriting canvas state', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        try {
            let resolveSlowSave!: () => void;
            mockWorkflowService.saveDraft.mockImplementationOnce(
                () =>
                    new Promise<void>((resolve) => {
                        resolveSlowSave = resolve;
                    }),
            );

            renderPage();
            await screen.findByTestId('designer-nodes');

            fireEvent.click(screen.getByRole('button', { name: 'Add Node' }));
            await vi.advanceTimersByTimeAsync(2000);
            expect(mockWorkflowService.saveDraft).toHaveBeenCalledTimes(1);

            fireEvent.click(screen.getByRole('button', { name: 'Add Node' }));
            resolveSlowSave();
            await vi.advanceTimersByTimeAsync(0);

            const renderedNodes = JSON.parse(
                screen.getByTestId('designer-nodes').textContent ?? '[]',
            ) as RenderedNode[];
            expect(renderedNodes.map((n) => n.id)).toEqual(['action-1', 'node-2', 'node-3']);
        } finally {
            vi.useRealTimers();
        }
    });
});
