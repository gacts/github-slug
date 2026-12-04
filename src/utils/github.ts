import { context } from '@actions/github'

/**
 * Get the environment variable with the given name, or the fallback value if not set or empty.
 *
 * NOTE: Whitespace is NOT trimmed, but env vars with only whitespace are considered empty.
 */
const getEnv = (name: string, fallback: string | null = null): string | null => {
  const v = process.env[name]
  if (typeof v !== 'string') {
    return fallback
  }

  if (v.trim() !== '') {
    return v
  }

  return fallback
}

/**
 * Get the type of ref that triggered the workflow run.
 *
 * @link https://docs.github.com/en/actions/reference/workflows-and-actions/variables
 */
const getRefType = (): 'branch' | 'tag' | null => {
  const env = getEnv('GITHUB_REF_TYPE')
  if (!env) {
    return null
  }

  // from the docs - valid values are `branch` or `tag`
  switch (env.trim().toLowerCase()) {
    case 'branch':
      return 'branch'
    case 'tag':
      return 'tag'
  }

  return null
}

/**
 * Get the fully-formed ref of the branch or tag that triggered the workflow run.
 *
 * From the docs:
 * - For workflows triggered by **push**, this is the branch or tag ref that was pushed.
 * - For workflows triggered by **pull_request that were not merged**, this is the pull request merge branch.
 *   If the pull request was merged, this is the branch it was merged into.
 * - For workflows triggered by **release**, this is the release tag created.
 * - For other triggers, this is the **branch or tag ref** that triggered the workflow run.
 * - For tags, it is `refs/tags/<tag_name>`.
 *
 * This is only set if a branch or tag is available for the event type.
 *
 * The ref given is fully-formed, meaning that for branches the format is `refs/heads/<branch_name>`.
 *
 * For pull request events except `pull_request_target` that were not merged, it is `refs/pull/<pr_number>/merge`.
 * `pull_request_target` events have the ref from the base branch.
 * For more information about pull request merge branches, see
 * https://docs.github.com/en/pull-requests/reference/pull-requests#pull-request-refs-and-merge-branches.
 *
 * @link https://docs.github.com/en/actions/reference/workflows-and-actions/variables
 */
const getRef = (): string | null => {
  const env = getEnv('GITHUB_REF') // try the env first
  if (env) {
    return env
  }

  // otherwise, try the context object
  if (context.ref) {
    return context.ref
  }

  return null
}

/**
 * Was the workflow triggered by a `delete` event?
 *
 * @link https://github.com/gacts/github-slug/issues/49
 * @link https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#delete
 */
const isEventNameDelete = (): boolean => {
  const eventName = getEnv('GITHUB_EVENT_NAME', context.eventName)
  if (!eventName) {
    return false
  }

  return eventName.trim().toLowerCase() === 'delete'
}

/**
 * Resolves the branch or tag that a ref-lifecycle event (`delete`, `create`) acted on.
 *
 * These events do NOT carry the affected ref in `GITHUB_REF`/`GITHUB_REF_TYPE` — those point to the
 * repository's default branch. The affected ref lives in the webhook payload instead: `payload.ref`
 * holds the **bare name** (e.g. `feature/foo` or `v1.2.3`, with no `refs/...` prefix) and
 * `payload.ref_type` tells whether it is a `branch` or a `tag`.
 *
 * @returns a `[type, name]` tuple (name is the bare ref name), or null when no usable ref is present.
 * @link https://github.com/gacts/github-slug/issues/49
 */
const getPayloadRefInfo = (): readonly [type: 'tag' | 'branch', name: string] | null => {
  const refType = context.payload.ref_type
  if (typeof refType !== 'string') {
    return null
  }

  const refName = context.payload.ref
  if (typeof refName !== 'string' || refName.trim() === '') {
    return null
  }

  return [refType.trim().toLowerCase() === 'tag' ? 'tag' : 'branch', refName]
}

/**
 * Was the workflow triggered on a branch?
 */
export const isOnBranch = (): boolean => {
  // delete events never expose the affected ref via GITHUB_REF/REF_TYPE (those name the default
  // branch), so trust the payload alone to tell a branch from a tag. (issue #49)
  if (isEventNameDelete()) {
    return getPayloadRefInfo()?.[0] === 'branch'
  }

  if (getRefType() === 'branch') {
    return true
  }

  const ref = getRef()
  if (ref) {
    const parts = ref.split('/')
    if (parts.length < 3) {
      return false
    }

    if (parts[0].trim().toLowerCase() !== 'refs') {
      return false
    }

    const type = parts[1].trim().toLowerCase()
    if (type !== 'heads' && type !== 'pull') {
      return false
    }

    return parts.slice(2).some((s) => !!s.trim())
  }

  return false
}

/**
 * Was the workflow triggered on a tag?
 */
export const isOnTag = (): boolean => {
  // see isOnBranch: delete events are resolved from the payload only. (issue #49)
  if (isEventNameDelete()) {
    return getPayloadRefInfo()?.[0] === 'tag'
  }

  if (getRefType() === 'tag') {
    return true
  }

  const ref = getRef()
  if (ref) {
    const parts = ref.split('/')
    if (parts.length < 3) {
      return false
    }

    if (parts[0].trim().toLowerCase() !== 'refs') {
      return false
    }

    if (parts[1].trim().toLowerCase() !== 'tags') {
      return false
    }

    return parts.slice(2).some((s) => !!s.trim())
  }

  return false
}

/**
 * Returns the current branch name (raw, unslugged), or null if not on a branch.
 */
export const currentBranch = (): string | null => {
  // delete events carry the removed ref in the payload, not GITHUB_REF (which names the default
  // branch). Trust the payload exclusively and never fall back to GITHUB_REF. (issue #49)
  if (isEventNameDelete()) {
    const refInfo = getPayloadRefInfo()

    return refInfo?.[0] === 'branch' ? refInfo[1].trim() : null
  }

  // pull_request events expose the source branch here
  const headRef = getEnv('GITHUB_HEAD_REF')
  if (headRef) {
    return headRef.trim()
  }

  const ref = getRef()
  if (ref) {
    const parts = ref.split('/') // [ 'refs', 'heads', 'feature', 'foo' ]
    if (parts.length < 3) {
      return null
    }

    if (parts[0].trim().toLowerCase() !== 'refs') {
      return null
    }

    const type = parts[1].trim().toLowerCase()
    if (type !== 'heads' && type !== 'pull') {
      return null
    }

    const branchName = parts
      .slice(2) // drop the first two parts
      .filter((s) => !!s.trim()) // drop empty parts
      .join('/') // recombine the remaining parts
      .trim()
    if (branchName) {
      return branchName
    }
  }

  return null
}

/**
 * Returns the current tag name, or null if not on a tag.
 */
export const currentTag = (): string | null => {
  // delete events carry the removed ref in the payload, not GITHUB_REF (which names the default
  // branch). Trust the payload exclusively and never fall back to GITHUB_REF. (issue #49)
  if (isEventNameDelete()) {
    const refInfo = getPayloadRefInfo()

    return refInfo?.[0] === 'tag' ? refInfo[1].trim() : null
  }

  const ref = getRef()
  if (ref) {
    const parts = ref.split('/') // [ 'refs', 'tags', 'v1.2.3' ]
    if (parts.length < 3) {
      return null
    }

    if (parts[0].trim().toLowerCase() !== 'refs') {
      return null
    }

    if (parts[1].trim().toLowerCase() !== 'tags') {
      return null
    }

    const tagName = parts
      .slice(2) // drop the first two parts
      .filter((s) => !!s.trim()) // drop empty parts
      .join('/') // recombine the remaining parts
      .trim()
    if (tagName) {
      return tagName
    }
  }

  return null
}

/**
 * Returns the commit SHA that triggered the workflow as a `[full, short]` tuple, e.g.
 * `['ffac537e6cbbf934b08745a378932722df287a53', 'ffac537']`, or null if not available.
 *
 * The short hash is the first 7 characters (GitHub short-SHA convention). Non-hex characters are
 * stripped; a hash shorter than 7 characters is treated as missing. The SHA value depends on the
 * event that triggered the workflow.
 */
export const commitHash = (): readonly [full: string, short: string] | null => {
  const shaHash = getEnv('GITHUB_SHA', context.sha)
  if (!shaHash) {
    return null
  }

  const clear = shaHash.toLowerCase().replace(/[^a-f0-9]/g, '')
  if (clear.length < 7) {
    return null
  }

  return [clear, clear.slice(0, 7)]
}

/**
 * Returns the current step id, suitable for `steps.<id>.outputs.*` references, or null when no user-defined id
 * is available.
 *
 * GITHUB_ACTION carries the step id (e.g. `slug` for a step declared with `id: slug`). When no explicit id is set
 * or the id is not usable in `steps.<id>.outputs.*` dot-notation, null is returned so the usage hint printed to the
 * log never renders an invalid reference:
 * - `__`-prefixed ids (e.g. `__self`, `__run`, `__<owner>_<repo>`) generated by the runner
 * - ids not matching GitHub Actions property-dereference syntax (`[a-zA-Z_][a-zA-Z0-9_-]*`, e.g. `0`, `1-slug`)
 *
 * @link https://docs.github.com/en/actions/reference/workflows-and-actions/variables
 * @link https://docs.github.com/en/actions/using-workflows/workflow-commands-for-github-actions#setting-an-id-for-a-step
 */
export const stepId = (): string | null => {
  const act = getEnv('GITHUB_ACTION', context.action)?.trim()
  if (!act || act.startsWith('__') || !/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(act)) {
    return null
  }

  return act
}
