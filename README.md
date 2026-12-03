# beacon-plan

A planning tool for BeaconAI that keeps everything in one GitHub repository:

- **Ideas**: proposals that people vote on and discuss.
- **Roadmap**: a ranked list of roadmap items grouped by horizon (Now / Next / Later), with progress from their sub-issues.
- **Issues**: the work, with status, priority, assignee and blockers.

Records are plain GitHub issues told apart by labels (`kind:idea`, `kind:roadmap`, `draft`, `status:*`, ...). The server talks to GitHub through the `gh` CLI as the developer's own identity. It is a prototype: there is no sign-in, and Projects v2 is not used.

## Prerequisites

- A GitHub repository for the plan data, named in `BAI_PLAN_GITHUB_REPO=owner/name`.
- `gh auth login` with the **repo** scope, or a `GH_TOKEN` with that scope. The server acts as that identity.
- The system labels in that repository. Create them once:

  ```
  export BAI_PLAN_GITHUB_REPO=owner/name
  task setup-labels        # or: bash scripts/setup-labels.sh
  ```

  The script writes labels to GitHub. It is safe to run again: it updates existing labels.

## Quick start: devcontainer

1. Optionally, on the host, export `BAI_PLAN_GITHUB_REPO` and `GH_TOKEN` (for example `export GH_TOKEN=$(gh auth token)`). The devcontainer passes both through.
2. Open the folder in VS Code and choose **Reopen in Container**.
3. In the container, run `task init`. It installs both services and creates `services/plan/server/.env` from `.env.example` (`task dotenv:create`, which keeps an existing `.env`). Set `BAI_PLAN_GITHUB_REPO` there unless the host already passes it.
4. Start the services. The devcontainer opens a bash terminal and these two when the folder opens:

   ```
   task server:start  # http://localhost:3100/api
   task front:start   # http://localhost:4300
   ```

Shell variables win over `.env`, except empty ones.

Run `task` to see every task. `task pre-commit` runs lint, the format check, tests and the build.

## Quick start: Docker Compose

Needs only Docker (and `gh` for the token):

```
export BAI_PLAN_GITHUB_REPO=owner/name
export GH_TOKEN=$(gh auth token)
docker compose -f infra/docker-compose.yml up -d --build
```

Open http://localhost:4300. nginx serves the UI and proxies `/api` to plan-server on port 3100. Stop the stack with `docker compose -f infra/docker-compose.yml down`. In the devcontainer, `task up` and `task down` do the same and take the token from `gh auth token` when `GH_TOKEN` is not set.

Both images build with the repository root as the build context, because the front build generates its API client from the server's `swagger.json`.

## More

- `CLAUDE.md`: repository layout and conventions.
- `GLOSSARY.md`: terms used in the UI and the code.
