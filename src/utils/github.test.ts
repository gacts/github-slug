import { context } from '@actions/github'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, test } from 'node:test'
import { commitHash, currentBranch, currentTag, isOnBranch, isOnTag, stepId } from './github.ts'

const ENV_KEYS = [
  'GITHUB_REF',
  'GITHUB_REF_TYPE',
  'GITHUB_HEAD_REF',
  'GITHUB_EVENT_NAME',
  'GITHUB_SHA',
  'GITHUB_ACTION',
] as const

type EnvMap = Partial<Record<(typeof ENV_KEYS)[number], string>>

type ContextSnapshot = {
  payload: typeof context.payload
  eventName: string
  sha: string
  ref: string
  action: string
}

let savedEnv: Record<string, string | undefined> = {}
let savedContext: ContextSnapshot

beforeEach(() => {
  savedEnv = {}
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key]
    delete process.env[key]
  }

  savedContext = {
    payload: context.payload,
    eventName: context.eventName,
    sha: context.sha,
    ref: context.ref,
    action: context.action,
  }

  context.payload = {}
  context.eventName = ''
  context.sha = ''
  context.ref = ''
  context.action = ''
})

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = savedEnv[key]
    }
  }

  context.payload = savedContext.payload
  context.eventName = savedContext.eventName
  context.sha = savedContext.sha
  context.ref = savedContext.ref
  context.action = savedContext.action
})

const applyEnv = (env: EnvMap) => {
  for (const [key, value] of Object.entries(env)) {
    process.env[key] = value
  }
}

describe('isOnBranch', () => {
  for (const [group, cases] of Object.entries({
    'real workflow triggers on branches': [
      [
        'push to default branch',
        { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' },
        true,
      ],
      [
        'push to nested branch',
        { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/feature/foo/bar', GITHUB_REF_TYPE: 'branch' },
        true,
      ],
      [
        'pull_request (unmerged)',
        {
          GITHUB_EVENT_NAME: 'pull_request',
          GITHUB_REF: 'refs/pull/42/merge',
          GITHUB_REF_TYPE: 'branch',
          GITHUB_HEAD_REF: 'feat/my-pr',
        },
        true,
      ],
      [
        'pull_request (merged)',
        {
          GITHUB_EVENT_NAME: 'pull_request',
          GITHUB_REF: 'refs/heads/main',
          GITHUB_REF_TYPE: 'branch',
          GITHUB_HEAD_REF: 'feat/my-pr',
        },
        true,
      ],
      [
        'pull_request_target',
        {
          GITHUB_EVENT_NAME: 'pull_request_target',
          GITHUB_REF: 'refs/heads/main',
          GITHUB_REF_TYPE: 'branch',
          GITHUB_HEAD_REF: 'fork-branch',
        },
        true,
      ],
      [
        'merge_group queue branch',
        {
          GITHUB_EVENT_NAME: 'merge_group',
          GITHUB_REF: 'refs/heads/gh-readonly-queue/main/pr-123-abc',
          GITHUB_REF_TYPE: 'branch',
        },
        true,
      ],
      [
        'workflow_dispatch on branch',
        { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/release/1.0', GITHUB_REF_TYPE: 'branch' },
        true,
      ],
    ],
    'fallback detection without GITHUB_REF_TYPE': [
      ['heads ref', { GITHUB_REF: 'refs/heads/feat/abc' }, true],
      ['pull merge ref', { GITHUB_REF: 'refs/pull/6/merge' }, true],
    ],
    'non-branch triggers and invalid refs': [
      ['empty environment', {}, false],
      ['push to tag', { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/tags/v1.2.3', GITHUB_REF_TYPE: 'tag' }, false],
      [
        'release published',
        { GITHUB_EVENT_NAME: 'release', GITHUB_REF: 'refs/tags/v1.2.3', GITHUB_REF_TYPE: 'tag' },
        false,
      ],
      ['tag ref without GITHUB_REF_TYPE', { GITHUB_REF: 'refs/tags/v1.0.0' }, false],
      ['deployment with commit SHA only', { GITHUB_EVENT_NAME: 'deployment', GITHUB_REF: '' }, false],
      ['slashes only', { GITHUB_REF: '/////////////' }, false],
      ['too short ref', { GITHUB_REF: 'refs/heads' }, false],
      ['non-refs prefix', { GITHUB_REF: 'foo/heads/main' }, false],
      ['trailing slash with empty branch name', { GITHUB_REF: 'refs/heads/' }, false],
    ],
  } satisfies Record<string, Array<[name: string, env: EnvMap, want: boolean]>>)) {
    describe(group, () => {
      for (const [name, env, want] of cases) {
        test(name, () => {
          applyEnv(env)
          assert.strictEqual(isOnBranch(), want)
        })
      }
    })
  }

  test('falls back to context.ref when GITHUB_REF is unset', () => {
    context.ref = 'refs/heads/main'
    assert.strictEqual(isOnBranch(), true)
  })

  describe('delete event', () => {
    // GITHUB_REF/REF_TYPE name the default branch on delete; only the payload tells what was removed
    test('branch deletion is on a branch', () => {
      applyEnv({ GITHUB_EVENT_NAME: 'delete', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' })
      context.payload = { ref: 'feature/old-branch', ref_type: 'branch' }
      assert.strictEqual(isOnBranch(), true)
    })

    test('tag deletion is not on a branch', () => {
      applyEnv({ GITHUB_EVENT_NAME: 'delete', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' })
      context.payload = { ref: 'v1.2.3', ref_type: 'tag' }
      assert.strictEqual(isOnBranch(), false)
    })
  })
})

describe('isOnTag', () => {
  for (const [group, cases] of Object.entries({
    'real workflow triggers on tags': [
      ['push to tag', { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/tags/v1.2.3', GITHUB_REF_TYPE: 'tag' }, true],
      [
        'release published',
        { GITHUB_EVENT_NAME: 'release', GITHUB_REF: 'refs/tags/v1.2.3', GITHUB_REF_TYPE: 'tag' },
        true,
      ],
      [
        'nested tag ref',
        { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/tags/releases/v1.2.3', GITHUB_REF_TYPE: 'tag' },
        true,
      ],
      ['tag ref without GITHUB_REF_TYPE', { GITHUB_REF: 'refs/tags/v1.2.3' }, true],
    ],
    'non-tag triggers and invalid refs': [
      ['empty environment', {}, false],
      [
        'push to branch',
        { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' },
        false,
      ],
      [
        'pull_request with version-like head ref',
        {
          GITHUB_EVENT_NAME: 'pull_request',
          GITHUB_REF: 'refs/pull/42/merge',
          GITHUB_REF_TYPE: 'branch',
          GITHUB_HEAD_REF: 'v1.2.3',
        },
        false,
      ],
      ['deployment with commit SHA only', { GITHUB_EVENT_NAME: 'deployment', GITHUB_REF: '' }, false],
      ['slashes only', { GITHUB_REF: '/////////////' }, false],
      ['too short ref', { GITHUB_REF: 'refs/tags' }, false],
      ['non-refs prefix', { GITHUB_REF: 'foo/tags/v1.0.0' }, false],
      ['trailing slash with empty tag name', { GITHUB_REF: 'refs/tags/' }, false],
    ],
  } satisfies Record<string, Array<[name: string, env: EnvMap, want: boolean]>>)) {
    describe(group, () => {
      for (const [name, env, want] of cases) {
        test(name, () => {
          applyEnv(env)
          assert.strictEqual(isOnTag(), want)
        })
      }
    })
  }

  test('falls back to context.ref when GITHUB_REF is unset', () => {
    context.ref = 'refs/tags/v2.0.0'
    assert.strictEqual(isOnTag(), true)
  })

  describe('delete event', () => {
    test('tag deletion is on a tag', () => {
      applyEnv({ GITHUB_EVENT_NAME: 'delete', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' })
      context.payload = { ref: 'v1.2.3', ref_type: 'tag' }
      assert.strictEqual(isOnTag(), true)
    })

    test('branch deletion is not on a tag', () => {
      applyEnv({ GITHUB_EVENT_NAME: 'delete', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' })
      context.payload = { ref: 'feature/old-branch', ref_type: 'branch' }
      assert.strictEqual(isOnTag(), false)
    })
  })
})

describe('currentBranch', () => {
  for (const [group, cases] of Object.entries({
    'branch workflows': [
      ['push to main', { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' }, 'main'],
      [
        'push to nested branch with special chars',
        { GITHUB_REF: '\n\r refs/heads/foo/bar_1.2.3(aaa_bbb)\t', GITHUB_REF_TYPE: 'branch' },
        'foo/bar_1.2.3(aaa_bbb)',
      ],
      [
        'merge_group queue branch',
        {
          GITHUB_EVENT_NAME: 'merge_group',
          GITHUB_REF: 'refs/heads/gh-readonly-queue/main/pr-123-abc',
          GITHUB_REF_TYPE: 'branch',
        },
        'gh-readonly-queue/main/pr-123-abc',
      ],
      [
        'pull_request uses GITHUB_HEAD_REF',
        {
          GITHUB_EVENT_NAME: 'pull_request',
          GITHUB_REF: 'refs/pull/42/merge',
          GITHUB_REF_TYPE: 'branch',
          GITHUB_HEAD_REF: 'feat/my-pr',
        },
        'feat/my-pr',
      ],
      [
        'pull_request_target uses GITHUB_HEAD_REF over base branch',
        {
          GITHUB_EVENT_NAME: 'pull_request_target',
          GITHUB_REF: 'refs/heads/main',
          GITHUB_REF_TYPE: 'branch',
          GITHUB_HEAD_REF: 'dependabot/npm/lodash-4.17.21',
        },
        'dependabot/npm/lodash-4.17.21',
      ],
      [
        'pull_request_review without GITHUB_HEAD_REF falls back to merge ref',
        { GITHUB_EVENT_NAME: 'pull_request_review', GITHUB_REF: 'refs/pull/42/merge', GITHUB_REF_TYPE: 'branch' },
        '42/merge',
      ],
    ],
    'fallback detection without GITHUB_REF_TYPE': [
      ['heads ref', { GITHUB_REF: 'refs/heads/feat/abc' }, 'feat/abc'],
      ['pull merge ref', { GITHUB_REF: 'refs/pull/6/merge' }, '6/merge'],
    ],
    'non-branch and invalid refs': [
      ['empty environment', {}, null],
      [
        'push to tag returns null',
        { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/tags/v1.2.3', GITHUB_REF_TYPE: 'tag' },
        null,
      ],
      [
        'release tag returns null',
        { GITHUB_EVENT_NAME: 'release', GITHUB_REF: 'refs/tags/v1.2.3', GITHUB_REF_TYPE: 'tag' },
        null,
      ],
      ['too short ref', { GITHUB_REF: 'branch/name' }, null],
      ['non-refs prefix', { GITHUB_REF: 'foo/heads/main' }, null],
      ['slashes only', { GITHUB_REF: '///////////' }, null],
      ['trailing slash with empty branch name', { GITHUB_REF: 'refs/heads/' }, null],
    ],
  } satisfies Record<string, Array<[name: string, env: EnvMap, want: string | null]>>)) {
    describe(group, () => {
      for (const [name, env, want] of cases) {
        test(name, () => {
          applyEnv(env)
          assert.strictEqual(currentBranch(), want)
        })
      }
    })
  }

  test('falls back to context.ref when GITHUB_REF is unset', () => {
    context.ref = 'refs/heads/main'
    assert.strictEqual(currentBranch(), 'main')
  })

  describe('delete event', () => {
    test('returns deleted branch name from payload.ref', () => {
      applyEnv({ GITHUB_EVENT_NAME: 'delete', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' })
      context.payload = { ref: 'feature/old-branch', ref_type: 'branch' }
      assert.strictEqual(currentBranch(), 'feature/old-branch')
    })

    // GITHUB_REF names the default branch on delete, so a tag deletion yields no branch at all
    test('returns null when a tag was deleted (payload.ref_type is tag)', () => {
      applyEnv({ GITHUB_EVENT_NAME: 'delete', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' })
      context.payload = { ref: 'v1.2.3', ref_type: 'tag' }
      assert.strictEqual(currentBranch(), null)
    })

    test('returns null when payload.ref is whitespace-only (no GITHUB_REF fallback)', () => {
      applyEnv({ GITHUB_EVENT_NAME: 'delete', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' })
      context.payload = { ref: '   ', ref_type: 'branch' }
      assert.strictEqual(currentBranch(), null)
    })
  })
})

describe('currentTag', () => {
  for (const [group, cases] of Object.entries({
    'tag workflows': [
      [
        'push to semver tag',
        { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/tags/v1.2.3', GITHUB_REF_TYPE: 'tag' },
        'v1.2.3',
      ],
      [
        'release published with slash in tag',
        { GITHUB_EVENT_NAME: 'release', GITHUB_REF: 'refs/tags/V1.2.3-RC1-foo/Bar', GITHUB_REF_TYPE: 'tag' },
        'V1.2.3-RC1-foo/Bar',
      ],
    ],
    'fallback detection without GITHUB_REF_TYPE': [
      ['tag ref', { GITHUB_REF: 'refs/tags/v2.0.0' }, 'v2.0.0'],
      ['nested tag ref', { GITHUB_REF: 'refs/tags/releases/v2.0.0' }, 'releases/v2.0.0'],
    ],
    'non-tag and invalid refs': [
      ['empty environment', {}, null],
      [
        'push to branch returns null',
        { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' },
        null,
      ],
      [
        'pull_request returns null',
        {
          GITHUB_EVENT_NAME: 'pull_request',
          GITHUB_REF: 'refs/pull/42/merge',
          GITHUB_REF_TYPE: 'branch',
          GITHUB_HEAD_REF: 'feat/x',
        },
        null,
      ],
      ['too short ref', { GITHUB_REF: 'tag/name' }, null],
      ['non-refs prefix', { GITHUB_REF: 'foo/tags/v1.0.0' }, null],
      ['slashes only', { GITHUB_REF: '///////////' }, null],
      ['trailing slash with empty tag name', { GITHUB_REF: 'refs/tags/' }, null],
    ],
  } satisfies Record<string, Array<[name: string, env: EnvMap, want: string | null]>>)) {
    describe(group, () => {
      for (const [name, env, want] of cases) {
        test(name, () => {
          applyEnv(env)
          assert.strictEqual(currentTag(), want)
        })
      }
    })
  }

  test('falls back to context.ref when GITHUB_REF is unset', () => {
    context.ref = 'refs/tags/v5.0.0'
    assert.strictEqual(currentTag(), 'v5.0.0')
  })

  describe('delete event', () => {
    test('returns deleted tag name from payload.ref', () => {
      applyEnv({ GITHUB_EVENT_NAME: 'delete', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' })
      context.payload = { ref: 'v9.9.9', ref_type: 'tag' }
      assert.strictEqual(currentTag(), 'v9.9.9')
    })

    test('returns null when a branch was deleted (payload.ref_type is branch)', () => {
      applyEnv({ GITHUB_EVENT_NAME: 'delete', GITHUB_REF: 'refs/heads/main', GITHUB_REF_TYPE: 'branch' })
      context.payload = { ref: 'feature/old-branch', ref_type: 'branch' }
      assert.strictEqual(currentTag(), null)
    })
  })
})

describe('commitHash', () => {
  for (const [group, cases] of Object.entries({
    'valid SHAs': [
      [
        'standard 40-char lowercase SHA',
        { GITHUB_SHA: 'ffac537e6cbbf934b08745a378932722df287a53' },
        ['ffac537e6cbbf934b08745a378932722df287a53', 'ffac537'],
      ],
      [
        'uppercase and whitespace are normalized',
        { GITHUB_SHA: ' 1B7578d\td5588727359951d82aa67442a19a9963f ' },
        ['1b7578dd5588727359951d82aa67442a19a9963f', '1b7578d'],
      ],
      ['minimum 7-char hex SHA', { GITHUB_SHA: '1b7578d' }, ['1b7578d', '1b7578d']],
    ],
    'missing or invalid SHAs': [
      ['empty environment', {}, null],
      ['too short (6 chars)', { GITHUB_SHA: '1b7578' }, null],
      ['non-hex characters only', { GITHUB_SHA: 'zzzzzzzzzz' }, null],
    ],
  } satisfies Record<string, Array<[name: string, env: EnvMap, want: readonly [string, string] | null]>>)) {
    describe(group, () => {
      for (const [name, env, want] of cases) {
        test(name, () => {
          applyEnv(env)
          assert.deepStrictEqual(commitHash(), want)
        })
      }
    })
  }

  test('falls back to context.sha when GITHUB_SHA is unset', () => {
    context.sha = 'ffac537e6cbbf934b08745a378932722df287a53'
    assert.deepStrictEqual(commitHash(), ['ffac537e6cbbf934b08745a378932722df287a53', 'ffac537'])
  })
})

describe('stepId', () => {
  for (const [group, cases] of Object.entries({
    'valid step ids': [
      ['simple id', { GITHUB_ACTION: 'slug' }, 'slug'],
      ['id with underscores and dashes', { GITHUB_ACTION: 'get_slug-v2' }, 'get_slug-v2'],
      ['id starting with single underscore', { GITHUB_ACTION: '_slug' }, '_slug'],
    ],
    'synthetic, invalid, or missing ids': [
      ['empty environment', {}, null],
      ['composite self-reference (__self)', { GITHUB_ACTION: '__self' }, null],
      ['uppercase __SELF', { GITHUB_ACTION: '__SELF' }, null],
      ['second composite self-reference (__self_2)', { GITHUB_ACTION: '__self_2' }, null],
      ['numeric anonymous id (0)', { GITHUB_ACTION: '0' }, null],
      ['numeric anonymous id (12)', { GITHUB_ACTION: '12' }, null],
      ['id starting with a digit (1-slug)', { GITHUB_ACTION: '1-slug' }, null],
      ['id starting with a dash (-slug)', { GITHUB_ACTION: '-slug' }, null],
      ['id containing a dot (foo.bar)', { GITHUB_ACTION: 'foo.bar' }, null],
      ['unnamed action (__gacts_github-slug)', { GITHUB_ACTION: '__gacts_github-slug' }, null],
      ['unnamed script (__run)', { GITHUB_ACTION: '__run' }, null],
    ],
  } satisfies Record<string, Array<[name: string, env: EnvMap, want: string | null]>>)) {
    describe(group, () => {
      for (const [name, env, want] of cases) {
        test(name, () => {
          applyEnv(env)
          assert.strictEqual(stepId(), want)
        })
      }
    })
  }

  test('falls back to context.action when GITHUB_ACTION is unset', () => {
    context.action = 'slug'
    assert.strictEqual(stepId(), 'slug')
  })
})
