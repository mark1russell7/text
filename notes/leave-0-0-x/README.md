# The packages leave the versions 0.0.x

A caret range of a version `0.0.x` accepts only that one version. Thus each release of such a package needs an edit in each dependent. `@mark1russell7/text` and `@mark1russell7/files` left these versions on 2026-12-30.

The patches of this folder change no repository until a person or a program applies them. Each name starts with `<owner>/<repository>`. Start each one with `git apply <file>` in its repository.

| Patch | Made on | What it does |
| --- | --- | --- |
| `mark1russell7/template-update-script.patch` | `b816f2ab` | The script `release-train:update` of the root. The release train then writes the bundles of `.github/actions` again in each update. |
| `mark1russell7/release-train.patch` | `6e0bdab` | The train puts each package name of a changeset in code font. The prose check refuses a bare name. |
| `mark1russell7/template.patch` | `b816f2ab` | The new rule `first-version` of `@mark1russell7/conventions`. |
| `mark1russell7/backup.patch` | `593aeea` | A changeset: the first npm release of `@procedures/backup` is 0.1.0. |
| `mark1russell7/ts-base.patch` | `8293743` | A changeset: `@mark1russell7/ts-base` goes from 0.0.7 to 0.1.0. |
| `mark1russell7/system-stack.patch` | `b3c79ef` | A changeset: `@mark1russell7/stack-yields` goes from 0.0.5 to 0.1.0. |
| `metrograph-labs/codeatlas.patch` | `a75ef47` | A changeset: `@mark1russell7/code-shape` goes from 0.0.5 to 0.1.0. |

On 2027-01-01, each patch applies to the default branch of its repository.

## What stays open

A query read each `package.json` and each catalog of the public repositories on 2027-01-01, 12:59 UTC. It found 133 ranges `0.0.x`:

| Package | Ranges | Repositories | The new range |
| --- | --- | --- | --- |
| `@mark1russell7/text` | 100 | 17 | `^0.2.0` |
| `@mark1russell7/files` | 26 | 7 | `^0.3.0` |
| `@mark1russell7/code-shape` | 7 | 6 | `^0.1.0`, after its release |

- No patch of this folder moves these ranges. The release train moves them, in the order of the dependencies.
- In the train run 53138273129 of 2027-01-01, most waits named the release of `template` or of `ste-lint`.
- The update of `template` (pull request 954) is red, because its bundles are not current. The update script corrects the cause for each later update.
- The update of `ste-lint` (pull request 231) is red, because its changeset has a bare package name. The patch of the train corrects the cause. The branch itself needs a new build.
- The update of `client` stops with an error: the manifest of `packages/optional-schema` is not current after the generator. A person must examine that update.
- After each changeset, the package needs its release from `release.yml`. The first npm publish of `@procedures/backup` needs the maintainer.

The command `ranges` of the release train gives the same count later: `node packages/release-train/src/bin.ts ranges`.

## The order

1. Apply `template-update-script.patch` and `release-train.patch`, and merge them. They correct the causes. The two red branches need step 2.
2. Add the label `release-train:retry` to the pull requests 954 of `template` and 231 of `ste-lint`. The train then builds the two branches again. Or correct them by hand. On the branch of 954, start `pnpm build:actions`. In the changeset of 231, put the package name in code font.
3. Examine the update of `client`. Its ranges of `text` and `files` do not move before its error goes.
4. Apply the four changesets.
5. Apply `template.patch` before 2027-01-08. The rule warns until 2027-01-22, and a new rule warns for 14 days or more.

## The rule

The rule `first-version` refuses a published package at a version `0.0.x` with no minor bump that waits. It also refuses a new package at `0.0.0` with only a patch, because its first release is then 0.0.1. The rule takes the next version from `semver`, and it reads the groups `fixed` and `linked` of Changesets.

On 2027-01-01, the rule named the four packages of the table. With the changesets, it passes in each of the four repositories.
