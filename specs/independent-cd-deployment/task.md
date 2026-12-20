# Independent CD Deployment Tasks

- [x] Add `workflow_dispatch` inputs for ref and independent backend/frontend selection.
- [x] Preserve automatic successful-CI deployment for both targets.
- [x] Make backend and frontend job conditions independently selectable.
- [ ] Validate workflow syntax.

## Validation

- `get_errors` on `.github/workflows/cd.yml`: no errors detected.
- Run `actionlint` if available to validate GitHub Actions expressions and workflow structure.
