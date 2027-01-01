# The packages leave the versions 0.0.x

A caret range of a version `0.0.x` accepts only that one version. Thus each release of such a package needs an edit in each dependent. `@mark1russell7/text` and `@mark1russell7/files` left these versions on 2026-12-30.

The patches of this folder change no repository until a person or a program applies them. Each name is `<owner>/<repository>.patch`. Start each one with `git apply <file>` in its repository.

| Patch | Commit | What it does |
| --- | --- | --- |
| `mark1russell7/ste-lint.patch` | `4400269`, the branch `release-train/break-mark1russell7__files` | It repairs the tests and the prose check of the update to `files` 0.1.0 (pull request 200). |
| `mark1russell7/backup.patch` | `593aeea` | A changeset: the first npm release of `@procedures/backup` is 0.1.0. |
| `mark1russell7/ts-base.patch` | `8293743` | A changeset: `@mark1russell7/ts-base` goes from 0.0.7 to 0.1.0. |
| `mark1russell7/system-stack.patch` | `b3c79ef` | A changeset: `@mark1russell7/stack-yields` goes from 0.0.5 to 0.1.0. |
| `metrograph-labs/codeatlas.patch` | `a75ef47` | A changeset: `@mark1russell7/code-shape` goes from 0.0.5 to 0.1.0. |
| `mark1russell7/template.patch` | `63b35a99` | The new rule `first-version` of `@mark1russell7/conventions`. |

## What stays open

- On 2027-01-01, 18 public repositories had 103 ranges `0.0.x` of `text`, and 8 had 27 ranges `0.0.x` of `files`.
- No patch of this folder moves these ranges. The release train moves them, in the order of the dependencies.
- The new range of `text` is `^0.2.0`, because 0.2.0 has the repairs of the redactor. The new range of `files` is `^0.1.0`.
- In the train run of 2026-12-31 23:50 UTC, 45 of the 56 repositories that waited named the release of `ste-lint`.
- The update of `template` (pull request 954) also holds the train. Its bundle `site-pages.mjs` is not current: start `pnpm build:actions` on its branch.
- After each patch, the package needs its release from `release.yml`. The first npm publish of `@procedures/backup` needs the maintainer.

## The order

1. Apply the patch of `ste-lint` first. Most repositories wait for its release, so their ranges do not move before it.
2. Apply the four changesets.
3. Apply the patch of `template` before 2027-01-08. The rule warns until 2027-01-22, and a new rule warns for 14 days or more.

## The rule

The rule `first-version` refuses a published package at a version `0.0.x` with no minor bump that waits. It also refuses a new package at `0.0.0` with only a patch, because its first release is then 0.0.1. The rule takes the next version from `semver`, and it reads the groups `fixed` and `linked` of Changesets.

On 2027-01-01, the rule named the four packages of the table. With the changesets, it passes in each of the four repositories.
