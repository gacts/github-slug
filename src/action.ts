import { getInput } from '@actions/core'

/**
 * Mirrors the INPUTS of the action from `action.yml`.
 *
 * IMMUTABLE object.
 */
export const inputs: Readonly<{
  toSlug: string | null
}> = Object.freeze({
  toSlug: getInput('to-slug') || null,
})

// ------------------------------------------------------------------------------------------------

type Output<T extends string | boolean | number> = {
  /** Output name as declared in `action.yml` (kebab-case). */
  readonly name: string
  readonly description: string
  value: T | null
}

/**
 * Mirrors the OUTPUTS of the action from `action.yml` (keep them in sync!).
 *
 * MUTABLE object - values are set during the action run.
 */
export const outputs: {
  isBranch: Output<boolean>
  isTag: Output<boolean>
  branchName: Output<string>
  branchNameSlug: Output<string>
  tagName: Output<string>
  tagNameSlug: Output<string>
  commitHash: Output<string>
  commitHashShort: Output<string>
  version: Output<string>
  versionMajor: Output<number>
  versionMinor: Output<number>
  versionPatch: Output<number>
  versionSemantic: Output<string>
  slug: Output<string>
} = {
  isBranch: { name: 'is-branch', value: false, description: 'Whether the workflow was triggered on a branch' },
  isTag: { name: 'is-tag', value: false, description: 'Whether the workflow was triggered on a tag' },
  branchName: { name: 'branch-name', value: null, description: 'Current branch name (branch builds)' },
  branchNameSlug: { name: 'branch-name-slug', value: null, description: 'Slugged current branch name (branch builds)' },
  tagName: { name: 'tag-name', value: null, description: 'Current tag name (tag builds)' },
  tagNameSlug: { name: 'tag-name-slug', value: null, description: 'Slugged current tag name (tag builds)' },
  commitHash: { name: 'commit-hash', value: null, description: 'Full commit SHA hash' },
  commitHashShort: { name: 'commit-hash-short', value: null, description: 'Short commit SHA hash' },
  version: { name: 'version', value: null, description: 'Cleaned and slugged version ([X[.Y[.Z]]][-build])' },
  versionMajor: { name: 'version-major', value: 0, description: 'Major version number' },
  versionMinor: { name: 'version-minor', value: 0, description: 'Minor version number' },
  versionPatch: { name: 'version-patch', value: 0, description: 'Patch version number' },
  versionSemantic: { name: 'version-semantic', value: null, description: 'Semantic version string (X.Y.Z[-build])' },
  slug: { name: 'slug', value: null, description: 'Slugged value of the "to-slug" input' },
}
