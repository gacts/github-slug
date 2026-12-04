import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { parseVersion } from './parser.ts'

describe('parseVersion', () => {
  for (const [group, cases] of Object.entries({
    'numeric versions': [
      ['major only', '1', { major: 1, minor: null, patch: null, tail: null }],
      ['major and minor', '1.2', { major: 1, minor: 2, patch: null, tail: null }],
      ['full semver', '1.2.3', { major: 1, minor: 2, patch: 3, tail: null }],
      ['all zeros', '0.0.0', { major: 0, minor: 0, patch: 0, tail: null }],
      ['four numeric parts move fourth into tail', '0.0.0.0', { major: 0, minor: 0, patch: 0, tail: '0' }],
      ['leading zeros are stripped from numbers', '001.0003.00000002', { major: 1, minor: 3, patch: 2, tail: null }],
    ],
    prefixes: [
      ['v prefix', 'v1.2', { major: 1, minor: 2, patch: null, tail: null }],
      ['uppercase V prefix with dash tail', 'V2-rc1', { major: 2, minor: null, patch: null, tail: 'rc1' }],
      ['v. prefix with plus tail', 'v.1.2+rc1', { major: 1, minor: 2, patch: null, tail: 'rc1' }],
      ['ver- prefix', 'ver-1.2.3', { major: 1, minor: 2, patch: 3, tail: null }],
      ['mixed-case vEr_ prefix', 'vEr_1.2.3', { major: 1, minor: 2, patch: 3, tail: null }],
      ['version. prefix with four parts', 'version.1.2.3.4', { major: 1, minor: 2, patch: 3, tail: '4' }],
      ['uppercase VERSION_ prefix', 'VERSION_1.2-3+rc2', { major: 1, minor: 2, patch: null, tail: '3+rc2' }],
      ['prefix with space separator', 'version 1.2.3', { major: 1, minor: 2, patch: 3, tail: null }],
    ],
    'tails and normalization': [
      ['zero major with dashed tail', '0-0', { major: 0, minor: null, patch: null, tail: '0' }],
      ['underscore after major enters tail', '1_2', { major: 1, minor: null, patch: null, tail: '2' }],
      ['dash after minor enters tail', '1.2-3', { major: 1, minor: 2, patch: null, tail: '3' }],
      [
        'surrounding whitespace and control chars',
        '\t v1.2.3\t-RC1\r\n \t',
        { major: 1, minor: 2, patch: 3, tail: 'RC1' },
      ],
      [
        'major with space-separated tail',
        'v1 some-feature',
        { major: 1, minor: null, patch: null, tail: 'some-feature' },
      ],
      [
        'minor with space-separated tail',
        'ver1.2 some-feature',
        { major: 1, minor: 2, patch: null, tail: 'some-feature' },
      ],
      [
        'patch with space-separated tail',
        'version1.2.3 some-feature',
        { major: 1, minor: 2, patch: 3, tail: 'some-feature' },
      ],
      [
        'space-separated numbers in tail',
        'v1 2 some-feature',
        { major: 1, minor: null, patch: null, tail: '2-some-feature' },
      ],
      ['trailing dot after major is ignored', '1.', { major: 1, minor: null, patch: null, tail: null }],
      ['trailing dot after minor is ignored', '1.2.', { major: 1, minor: 2, patch: null, tail: null }],
      ['trailing dash after patch is ignored', '1.2.3-', { major: 1, minor: 2, patch: 3, tail: null }],
      ['trailing space after patch is ignored', '1.2.3 ', { major: 1, minor: 2, patch: 3, tail: null }],
      ['double dot puts second number into tail', '1..2', { major: 1, minor: null, patch: null, tail: '2' }],
      ['emoji is stripped from tail', 'v1.2.3🚀', { major: 1, minor: 2, patch: 3, tail: null }],
      [
        'complex prerelease and build metadata',
        'version_1.2.3-beta.1+b.42',
        { major: 1, minor: 2, patch: 3, tail: 'beta.1+b.42' },
      ],
      [
        'slashes and spaces in tail become dashes',
        'v1.2/foo bar_baz',
        { major: 1, minor: 2, patch: null, tail: 'foo-bar_baz' },
      ],
      ['letter immediately after major enters tail', '1e5', { major: 1, minor: null, patch: null, tail: 'e5' }],
    ],
    'invalid inputs': [
      ['empty string', '', null],
      ['whitespace only', ' \t\r\n ', null],
      ['v prefix only', 'v', null],
      ['ver prefix only', 'ver', null],
      ['version prefix only', 'version', null],
      ['word only', 'foo', null],
      ['unknown prefix before digits', 'va1.2.3', null],
      ['double separator after prefix', 'v--1.2.3', null],
      ['leading dot before digits', '.1.2.3', null],
      ['leading dash before digits', '-1.2.3', null],
      ['non-version prefix before version', 'PR-1 ver1.2_RC-2-3-test', null],
    ],
  } satisfies Record<string, Array<[name: string, give: string, want: ReturnType<typeof parseVersion>]>>)) {
    describe(group, () => {
      for (const [name, give, want] of cases) {
        test(`${name} (${JSON.stringify(give)})`, () => {
          assert.deepStrictEqual(parseVersion(give), want)
        })
      }
    })
  }
})
