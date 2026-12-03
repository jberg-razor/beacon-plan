#!/usr/bin/env bash
# RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
# License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

# Creates or updates the beacon-plan system labels in BAI_PLAN_GITHUB_REPO (owner/name).
# Idempotent: --force updates the color and description of a label that already exists.
set -euo pipefail

REPO="${BAI_PLAN_GITHUB_REPO:-}"
if [[ ! "$REPO" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]]; then
  echo "Set BAI_PLAN_GITHUB_REPO=owner/name (got '${REPO}')" >&2
  exit 1
fi

# name|color (hex, no #)|description
LABELS=(
  "kind:idea|7057ff|beacon-plan: an Idea"
  "kind:roadmap|0e8a16|beacon-plan: a Roadmap item"
  "draft|d4c5f9|beacon-plan: a draft issue, not committed to work yet"
  "status:triage|fbca04|beacon-plan status: needs triage"
  "status:todo|c5def5|beacon-plan status: to do"
  "status:progress|1d76db|beacon-plan status: in progress"
  "status:review|5319e7|beacon-plan status: in review"
  "priority:urgent|b60205|beacon-plan priority: urgent"
  "priority:high|d93f0b|beacon-plan priority: high"
  "priority:medium|fbca04|beacon-plan priority: medium"
  "priority:low|c2e0c6|beacon-plan priority: low"
  "idea:draft|ededed|beacon-plan idea status: draft"
  "idea:discussing|bfd4f2|beacon-plan idea status: under discussion"
  "idea:accepted|0e8a16|beacon-plan idea status: accepted"
  "idea:parked|bfbfbf|beacon-plan idea status: parked"
  "horizon:now|36927a|beacon-plan roadmap horizon: now"
  "horizon:next|7fc8b5|beacon-plan roadmap horizon: next"
  "horizon:later|c9e9e1|beacon-plan roadmap horizon: later"
)

for entry in "${LABELS[@]}"; do
  IFS='|' read -r name color description <<<"$entry"
  gh label create "$name" --repo "$REPO" --color "$color" --description "$description" --force
done

echo "Labels are up to date in ${REPO}."
