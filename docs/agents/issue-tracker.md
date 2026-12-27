# Issue tracker: Local Markdown

Issues and specs for this repo live as markdown files in `.scratch/`.

## Where the tracker lives

- `.scratch` is ignored by this repo and is its own git repo. Never `git add` it here.
- **Commit every ticket edit as you make it**, with no branch or approval:
  `git -C .scratch add <your files> && git -C .scratch commit -m "<effort> NN: <summary>"` (for a spec, plan or map,
  `<effort>: <summary>`). Add files by path, never `-A`: another session may have edits in progress.
- **Never discard tracker files you didn't write**: no `checkout`, `restore`, `stash`, `reset` or `clean` on them. For
  the same reason, never run `git clean -x` or `-X` in this repo.
- **Search it by path.** `.scratch` is gitignored, so repo-wide searches skip it.
- **Other worktrees don't have it.** Use the copy in the main checkout.

## Layout

One directory per effort, `.scratch/<effort>/`:

| File | Holds |
| --- | --- |
| `issues/<NN>-<slug>.md` | One ticket per file, numbered from `01`. Never a combined tickets file |
| `spec.md` (optional) | What to build, and the decisions behind it |
| `plan.md` (optional) | How to get there: order, phases, what can run in parallel. Status stays in the tickets |
| `map.md` (optional) | For work that is still unclear: notes, decisions so far, open questions |

A small effort needs only tickets. Put a small finding in an existing ticket before filing a new one.

## Ticket format

```markdown
# 03 - Short title

Status: ready-for-agent
Blocked by: 01, 02

What is wanted, and how to tell it's done.

## Comments
```

- `Status:` has one value from `triage-labels.md` and nothing after it.
- `Blocked by:` is optional. A ticket is unblocked when every ticket it lists is `resolved`.
- Comments and history append under `## Comments`.
- Set `Status: resolved` only once the work is finished and checked.

## When a skill says "publish to the issue tracker"

Create a file under `.scratch/<effort>/`, creating the directory if needed, then commit it in `.scratch`.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the ticket number.

## Wayfinding operations

Used by `/wayfinder`, with `map.md` as the map and one ticket per question.

- **Child ticket**: the question goes in the body, with a `Type:` line (`research`/`prototype`/`grilling`/`task`).
- **Frontier**: tickets that are `open` and unblocked; first by number wins.
- **Claim**: set `Status: claimed` and commit before any work.
- **Resolve**: append the answer under `## Answer`, set `Status: resolved`, add a one-line pointer to the map's
  decisions so far, then commit both files.
