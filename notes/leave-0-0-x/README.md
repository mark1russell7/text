# The packages leave the versions 0.0.x

A caret range of a version `0.0.x` accepts only that one version. Thus each release of such a package needs an edit in each dependent. `@mark1russell7/text` and `@mark1russell7/files` left these versions on 2026-12-30.

The patches of this folder do the rest in the other repositories. Each name is `<owner>/<repository>.patch`. Start each one with `git apply <file>` in its repository.

| Patch | Commit | What it does |
| --- | --- | --- |
| `mark1russell7/ste-lint.patch` | `4400269`, the branch `release-train/break-mark1russell7__files` | It repairs the tests and the prose check of the update to `files` 0.1.0 (pull request 200). |
| `mark1russell7/backup.patch` | `593aeea` | A changeset: the first npm release of `@procedures/backup` is 0.1.0. |
| `mark1russell7/ts-base.patch` | `8293743` | A changeset: `@mark1russell7/ts-base` goes from 0.0.7 to 0.1.0. |
| `mark1russell7/system-stack.patch` | `b3c79ef` | A changeset: `@mark1russell7/stack-yields` goes from 0.0.5 to 0.1.0. |
| `metrograph-labs/codeatlas.patch` | `a75ef47` | A changeset: `@mark1russell7/code-shape` goes from 0.0.5 to 0.1.0. |
| `mark1russell7/template.patch` | `63b35a99` | The new rule `first-version` of `@mark1russell7/conventions`. |

## The order

1. Apply the patch of `ste-lint` first. Most repositories wait for its release, so their ranges do not move before it.
2. Apply the four changesets.
3. Apply the patch of `template` before 2027-01-08. The rule warns until 2027-01-22, and a new rule warns for 14 days or more.

## The rule

The rule `first-version` refuses a published package at a version `0.0.x` with no minor bump that waits. It also refuses a new package at `0.0.0` with only a patch, because its first release is then 0.0.1.

On 2027-01-01, the rule named the four packages of the table. With the changesets, it passes in each of the four repositories.
