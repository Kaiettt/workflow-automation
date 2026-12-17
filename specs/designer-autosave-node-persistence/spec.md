# Designer Auto-Save Node Persistence

## Requirements

Dragging or editing nodes on the workflow designer canvas must not be overwritten when draft auto-save requests or background draft refetches are slow:

- `DesignerPage` must hydrate `nodes` and `edges` from `draft` once per `workflowId` (with explicit restores continuing to update canvas state via `handleRestoreSuccess`).
- `useSaveDraftMutation.onSuccess` must update the `draftKeys.detail(id)` cache in place via `setQueryData` instead of invalidating and re-fetching `GET /draft`.
- `useDraftAutoSave` must keep a stable `saveDraft` callback across mutation status transitions (`idle` → `pending` → `success`) and serialize/coalesce overlapping in-flight saves so only one `saveDraft` request runs at a time and the latest canvas snapshot is always persisted.

## Acceptance Criteria

- **AC-1**: Adding or dragging nodes while a slow `saveDraft` request is in flight does not lose those nodes when the save completes.
- **AC-2**: `useSaveDraftMutation` updates `draftKeys.detail(id)` in place without firing a redundant `GET /draft` refetch.
- **AC-3**: `useDraftAutoSave` does not re-trigger debounced saves solely due to `saveDraftMutation` status changes, and queues only the latest pending snapshot while a save is in flight.

## Scenarios

### SC-DES-SAVE-01: Slow auto-save completion preserves newer canvas nodes
Given `DesignerPage` has loaded a workflow draft and a debounced `saveDraft` call is in flight
When the user adds another node before `saveDraft` resolves
Then completing `saveDraft` does not overwrite React Flow state and the newly added node remains on the canvas.

### SC-DES-SAVE-02: Overlapping slow saves are serialized and coalesced
Given `useDraftAutoSave` has an in-flight `saveDraft` call
When `nodes` change again and the debounce timer elapses before the first save resolves
Then a concurrent second `saveDraft` is not started, and once the first save completes, the latest node snapshot is saved next.
