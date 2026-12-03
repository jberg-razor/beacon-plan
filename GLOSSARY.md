# Glossary

Terms and concepts used in the beacon-plan UI and code.

---

## Records

| Term | Definition |
|---|---|
| **Idea** | A proposal: a GitHub issue labeled `kind:idea`. People vote on it (`+1` reactions) and discuss it in comments. Its status is an `idea:draft`, `idea:discussing`, `idea:accepted` or `idea:parked` label. An idea can lead to a **Roadmap item**, or be a proposed approach to one or more existing **Issues**. One Idea type covers both, and the links decide which it is. |
| **Draft issue** | A work issue planned from an idea but not yet committed to: a sub-issue of the idea with the `draft` label. It has a real issue number. Issue lists hide drafts by default. |
| **Commit to Work** | The action that turns an idea's draft issues into work. Each chosen draft loses the `draft` label, gets the chosen status (`todo` or `triage`) and, if a roadmap item is chosen, moves from the idea's sub-issues to that item's sub-issues. It can also mark the idea accepted. |
| **Roadmap item** | A planned outcome: a GitHub issue labeled `kind:roadmap`. Its work issues are its sub-issues, and its progress is closed sub-issues divided by all sub-issues. It has a **Horizon**, a **Rank**, an optional owner and an optional target quarter (free text, for example "Q1 2027"). |
| **Horizon** | How soon a roadmap item is planned: `horizon:now`, `horizon:next` or `horizon:later`. The roadmap groups its ranked list by horizon. Changing it is an edit of the item. |
| **Rank** | A roadmap item's position in the one ranked list: position is priority. Stored in the plan repo file `.beacon-plan/roadmap.json` as `{ "order": [...] }`. A save based on an old version of the file is refused (409). |
| **Issue** | A unit of work: any issue in the plan repo without a `kind:` label. Status is a `status:triage`, `status:todo`, `status:progress` or `status:review` label. Done means closed as completed, and delete means closed as not planned (never listed). Priority is a `priority:urgent`, `priority:high`, `priority:medium` or `priority:low` label. |
| **Current priorities** | The sidebar section that lists the roadmap items in the Now horizon. It was called "Now" in the first mockups. |

---

## Storage

| Term | Definition |
|---|---|
| **System labels** | The labels beacon-plan reads as fields (`kind:`, `status:`, `priority:`, `idea:`, `horizon:`, `draft`). `scripts/setup-labels.sh` creates them. The API hides them from an issue's `labels`. |
| **Metadata block** | A hidden HTML comment at the end of an issue body, `<!-- beacon-plan {...} -->`, that holds links that are not parent/child (idea to roadmap item, idea to issues, roadmap item target). The server strips it from `body` and rewrites it on save. |
| **Plan repo** | The GitHub repository in `BAI_PLAN_GITHUB_REPO` that holds every record, the rank file and idea attachments (`attachments/<idea#>/<file>`). |
