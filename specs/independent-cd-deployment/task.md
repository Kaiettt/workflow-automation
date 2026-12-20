# Independent CD Deployment Tasks

- [x] Add `workflow_dispatch` inputs for ref and independent backend/frontend selection.
- [x] Preserve automatic successful-CI deployment for both targets.
- [x] Make backend and frontend job conditions independently selectable.
- [x] Validate workflow syntax.

## Validation

- VS Code diagnostics on `.github/workflows/cd.yml`: no errors detected.
- Prettier 3.6.2 parsed the YAML successfully and reported formatting differences only (`npx --yes prettier@3.6.2 --check .github/workflows/cd.yml`).
- `actionlint` was not available locally, so expression-level GitHub Actions validation was not executed.
