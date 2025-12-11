# Repository Guidelines

## Project Structure & Module Organization
- **Root Workspace**: package.json, pnpm-workspace.yaml, and 	sconfig.base.json define the shared tooling for all packages. Docs live in docs/, including sprint artifacts and architecture references.
- **Applications**: Front end resides in pps/web (Vite + React + Ant Design). Backend lives in pps/api (NestJS). Shared cross-cutting code and TypeScript types belong to packages/shared.
- **Environment Assets**: .env.example templates exist under each app directory. Build artifacts stay out of source; only src/ folders and config files should be committed.

## Build, Test, and Development Commands
- pnpm install: bootstrap all workspace dependencies.
- pnpm --filter web dev / pnpm --filter api start:dev: run the front end and API with live reload.
- pnpm --filter web build and pnpm --filter api build: produce production bundles (Vite + Nest).
- pnpm --filter api test: execute Jest unit tests for the API. Add --watch during feature work.

## Coding Style & Naming Conventions
- TypeScript everywhere (Node 22+, TS 5). Follow Prettier defaults (2 spaces) and strict compiler settings from 	sconfig.base.json.
- Components, services, and modules use PascalCase (e.g., ComplaintTable.tsx, ComplaintModule). Shared utility functions use camelCase.
- Import shared code through @minyisuqiu/shared/* to avoid deep relative paths. Keep React files colocated under pps/web/src by feature.

## Testing Guidelines
- API tests use Jest (pps/api/src/**/*.spec.ts). Name files with .spec.ts and colocate near source for unit tests; e2e tests go under pps/api/test.
- Aim for meaningful coverage on business logic (validation, services). Before opening a PR, run pnpm --filter api test and any relevant front-end checks (e.g., pnpm --filter web test when added).

## Commit & Pull Request Guidelines
- Write imperative, scoped commit messages (e.g., eat(web): add complaint table skeleton). Group unrelated changes into separate commits.
- Pull requests should include: summary of changes, affected Story/issue ID, testing evidence (pnpm --filter ... commands), and screenshots/recordings for UI updates. Keep PRs focused on a single Story to simplify review.

## Security & Configuration Tips
- Never commit .env files; rely on the provided .env.example templates. For sensitive secrets, document them in sprint artifacts rather than source.
- JWT, database, and port configuration live in pps/api/.env; front end API base URLs live in pps/web/.env. Update both when endpoints move.
