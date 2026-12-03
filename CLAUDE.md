# CLAUDE.md

Guidance for Claude Code in this repository.

## What this is

**beacon-plan** is a planning tool for BeaconAI (ideas, a ranked roadmap, work issues) that stores everything in one GitHub repo through the issues API. It is a prototype that copies the stack and patterns of `../rag-in-a-box` (BeaconAI). Treat that checkout as **read-only** reference.

- Build spec (data model, API contract, decisions): `.plans/04-prototype.md`.
- Stack and code-style rules: `.plans/02-conventions.md`. Copy patterns and config from rag-in-a-box rather than inventing new ones.
- UI to build: the mockups in `.plans/mockups/`. Terms: `GLOSSARY.md`.

## Rules

- Write **American English** everywhere. Comments are at most 2 lines. CSS uses px only.
- Every first-party source file (`.ts .js .mjs .scss .css .sh`) starts with the two-line RazorX2 legend (see `scripts/setup-labels.sh`).
- Node 24, ESM, `.js` extensions in relative TypeScript imports.
- **Never call real GitHub in tests.** Tests mock `GhClient`. Do not create, edit or delete anything on GitHub during development unless the user asks for it.
- Never hand-edit the generated API client (`services/plan/front/dist/api-client/`).

## Layout

```
.devcontainer/              # javascript-node:24 + gh, go-task, java, docker-outside-of-docker, claude-code
Taskfile.yml taskfiles/     # task entry points (taskfiles/services/plan/{server,front}.yml)
infra/docker-compose.yml    # plan-server :3100, plan-front :4300 (repo-root build context)
scripts/setup-labels.sh     # creates the system labels in BAI_PLAN_GITHUB_REPO
services/plan/server/       # Express + TSOA, GitHub adapter over the gh CLI; writes dist/swagger.json
services/plan/front/        # Angular 21 + PrimeNG; generates dist/api-client/ from ../server/dist/swagger.json
```

The tasks expect these npm scripts in both services: `start` (dev server, server on 3100, front on 4300 with `/api` proxied to 3100), `generate`, `build` (runs `generate` first), `test`, `lint`, `lint:fix`, `format`, `format:check`. The server image runs `node dist/src/main.js`.

## Commands

In the devcontainer (Node, gh and task are installed):

```
task init            # dotenv:create (services/plan/server/.env), then npm ci in both services
task server:start    # API on :3100 (needs GH_TOKEN or gh auth, and BAI_PLAN_GITHUB_REPO in the shell or .env)
task front:start     # UI on :4300
task test | lint | format | build
task pre-commit      # shellcheck, then lint, format check, test and build per service
task up / task down  # Docker Compose stack
```

On a host without Node, run Node through Docker from the repo root (node:24 image, as the `node` user, npm cache in `.cache/npm`):

```
docker run --rm -u node -v "$PWD":/w -w /w/services/plan/server -e npm_config_cache=/w/.cache/npm node:24 npm ci
docker run --rm -u node -v "$PWD":/w -w /w/services/plan/server -e npm_config_cache=/w/.cache/npm node:24 npm test
```

openapi-generator needs Java: use the `openapitools/openapi-generator-cli` image or a Node image with a JRE for client generation.
