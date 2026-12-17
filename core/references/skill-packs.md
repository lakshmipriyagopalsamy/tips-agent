# Skill packs: how domain, team and practice knowledge plugs in

A **skill pack** is a short Markdown file with frontmatter. It teaches TIPS how *your* people build software. The workflow never changes; packs change what it notices, asks and recommends.

## Kinds

| Kind | Folder in `.tips/packs/` | What goes in it | Example |
|---|---|---|---|
| `core` | `core/` | Basics that apply everywhere (shipped with TIPS) | design-basics, small-prs |
| `language` | `languages/` | Language idioms and pitfalls | python, typescript-node |
| `framework` | `frameworks/` | Framework conventions | spring, django, react |
| `domain` | `domains/` | Business rules and risk areas | payments, healthcare-phi, logistics |
| `practice` | `practices/` | How you work: TDD, trunk-based, flags, release, security review | tdd, feature-flags |
| `team` | `team/` | One team's conventions, ownership, review norms | backend-guild, mobile-team |
| `org` | `org/<source>/` | Packs synced from a shared org repo (`tips sync`) — do not edit by hand | platform-standards |

## Format

```markdown
---
name: payments                 # unique, kebab-case
kind: domain                   # one of the kinds above
description: Rules for anything touching money movement.
applies_when:                  # any match loads the pack; {} = always
  paths: ["services/payments/**"]     # globs over files the change touches
  languages: ["java"]                 # repository/file languages
  keywords: ["refund", "charge"]      # matched against the requirement text
priority: high                 # high = quoted verbatim into slice prompts
owner: "@payments-team"        # who maintains this pack (optional)
---

## Decisions this pack always raises
- <Question>. Recommend: <default and why>.

## Conventions
- <Rule the code must follow>.

## Red flags for slicing
- <Where slices must not be cut, or what must ship separately>.

## Review checklist
- [ ] <What a reviewer checks>.
```

All four sections are optional. Keep a pack under ~150 lines: packs are loaded into the AI's context. Write rules a senior engineer on that team would actually enforce, not textbook advice.

## Load order and conflicts

`core` → `language` → `framework` → `domain` → `org` → `practice` → `team` → packs named in config `packs:`.

When two packs disagree, the later one wins, and TIPS says so in the decision's Context line ("team/backend-guild overrides languages/python here"). A `team` pack always beats a generic one.

## Matching

- A pack loads if **any** of `paths`, `languages` or `keywords` matches. Empty or missing `applies_when` means always.
- Before Phase 2, match on `keywords` and the repository's detected languages. After Phase 2, re-check `paths` against the files this change touches, and announce any newly loaded packs.

## How each section is used

| Section | Used in |
|---|---|
| Decisions this pack always raises | Phase 4: added to the decision candidates |
| Conventions | Phase 4 recommendations and Phase 6 prompt constraints |
| Red flags for slicing | Phase 5: hard rules for slice boundaries |
| Review checklist | Phase 6: appended to each slice prompt's PR walkthrough, and used by the walkthrough |

## Managing packs

With the CLI (`npx tips-agent ...` or `tips ...`):

- `tips pack list` shows what is installed and what is in the library.
- `tips pack add <name>` copies a library pack (e.g. `payments`, `python`, `tdd`) into the repo.
- `tips pack new <kind> <name>` creates a pack from the template for that kind.
- `tips source add <git-url|path>` and `tips sync` pull shared org packs into `.tips/packs/org/`.
- `tips validate` checks every pack's frontmatter and size.

Without the CLI: create the Markdown file in the right folder. That is all.
