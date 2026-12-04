import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { formatSlug, formatVersion } from './format.ts'

describe('formatSlug', () => {
  for (const [group, cases] of Object.entries({
    'basic formatting': [
      ['simple string', 'foo', 'foo'],
      ['mixed case and slash', 'feature/Fix-Something', 'feature-fix-something'],
      ['dirty branch name', ' Foo_bar--_--baz V1.2.3 %_#$ \t\n\r ', 'foo-bar-baz-v1-2-3-percent-dollar'],
      ['dirty tag name', '\n\r foo/bar_1.2.3(aaa_bbb)\t', 'foo-bar-1-2-3-aaa-bbb'],
      ['semver with prerelease and build', 'v1.2.3-RC1+build.42', 'v1-2-3-rc1-build-42'],
      ['all pre-replaced separator chars', 'a.b_c/d(e)f#g+h', 'a-b-c-d-e-f-g-h'],
    ],
    'empty and symbols only': [
      ['empty string', '', ''],
      ['whitespace only', ' \t\r\n ', ''],
      ['slashes only', '///////////////', ''],
      ['special symbols only', '^*()_=+\\/?~`@;:\'"', ''],
      ['emoji only', '🚀🔥', ''],
    ],
  } satisfies Record<string, Array<[name: string, give: string, want: string]>>)) {
    describe(group, () => {
      for (const [name, give, want] of cases) {
        test(`${name} (${JSON.stringify(give)})`, () => {
          assert.strictEqual(formatSlug(give), want)
        })
      }
    })
  }
})

describe('formatVersion', () => {
  for (const [group, cases] of Object.entries({
    'valid versions': [
      ['full semver', { tagOrBranch: 'v1.2.3' }, { major: 1, minor: 2, patch: 3, slug: '1.2.3', semantic: '1.2.3' }],
      ['major only', { tagOrBranch: 'v1' }, { major: 1, minor: 0, patch: 0, slug: '1', semantic: '1.0.0' }],
      ['major and minor', { tagOrBranch: 'v1.2' }, { major: 1, minor: 2, patch: 0, slug: '1.2', semantic: '1.2.0' }],
      [
        'partial version with tail',
        { tagOrBranch: 'ver.1.2-foo+RC1' },
        { major: 1, minor: 2, patch: 0, slug: '1.2-foo-rc1', semantic: '1.2.0-foo-rc1' },
      ],
      [
        'zero major version',
        { tagOrBranch: 'version_0.2.3' },
        { major: 0, minor: 2, patch: 3, slug: '0.2.3', semantic: '0.2.3' },
      ],
      [
        'emoji tail collapses to clean version',
        { tagOrBranch: '1.2.3-🚀' },
        { major: 1, minor: 2, patch: 3, slug: '1.2.3', semantic: '1.2.3' },
      ],
      [
        'tag or branch takes precedence over commit hash',
        { tagOrBranch: 'v1.2.3', commitHash: '1b7578dd5588727359951d82aa67442a19a9963f' },
        { major: 1, minor: 2, patch: 3, slug: '1.2.3', semantic: '1.2.3' },
      ],
    ],
    'non-version tag or branch': [
      [
        'slugged branch name',
        { tagOrBranch: 'foo/bar_1.2.3(aaa_bbb)' },
        { major: 0, minor: 0, patch: 0, slug: 'foo-bar-1-2-3-aaa-bbb', semantic: '0.0.0-foo-bar-1-2-3-aaa-bbb' },
      ],
      [
        'whitespace-containing tag',
        { tagOrBranch: 'foo-\tbar  ' },
        { major: 0, minor: 0, patch: 0, slug: 'foo-bar', semantic: '0.0.0-foo-bar' },
      ],
      [
        'unslugable tag falls back to undefined-version without using commit hash',
        { tagOrBranch: '🚀🔥', commitHash: '1b7578dd5588727359951d82aa67442a19a9963f' },
        { major: 0, minor: 0, patch: 0, slug: 'undefined-version', semantic: '0.0.0-undefined-version' },
      ],
    ],
    'commit hash fallback': [
      [
        'full commit hash is truncated to 7 chars',
        { commitHash: '1b7578dd5588727359951d82aa67442a19a9963f' },
        { major: 0, minor: 0, patch: 0, slug: '1b7578d', semantic: '0.0.0-1b7578d' },
      ],
      [
        'whitespace tag falls back to trimmed lowercase short hash',
        { tagOrBranch: '   ', commitHash: '  AbCdEf12345  ' },
        { major: 0, minor: 0, patch: 0, slug: 'abcdef1', semantic: '0.0.0-abcdef1' },
      ],
      [
        'unslugable commit hash falls back to undefined-version',
        { tagOrBranch: null, commitHash: '🚀🔥' },
        { major: 0, minor: 0, patch: 0, slug: 'undefined-version', semantic: '0.0.0-undefined-version' },
      ],
    ],
    'undefined-version fallback': [
      [
        'empty input object',
        {},
        { major: 0, minor: 0, patch: 0, slug: 'undefined-version', semantic: '0.0.0-undefined-version' },
      ],
      [
        'null values',
        { tagOrBranch: null, commitHash: null },
        { major: 0, minor: 0, patch: 0, slug: 'undefined-version', semantic: '0.0.0-undefined-version' },
      ],
      [
        'whitespace-only values',
        { tagOrBranch: '  \t ', commitHash: ' \n ' },
        { major: 0, minor: 0, patch: 0, slug: 'undefined-version', semantic: '0.0.0-undefined-version' },
      ],
    ],
  } satisfies Record<
    string,
    Array<[name: string, give: Parameters<typeof formatVersion>[0], want: ReturnType<typeof formatVersion>]>
  >)) {
    describe(group, () => {
      for (const [name, give, want] of cases) {
        test(`${name} (${JSON.stringify(give)})`, () => {
          assert.deepStrictEqual(formatVersion(give), want)
        })
      }
    })
  }
})
