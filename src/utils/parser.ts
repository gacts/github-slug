/**
 * Parse a version string into its components.
 *
 * @example
 * ```javascript
 * parseVersion('1')                         // { major: 1, minor: null, patch: null, tail: null }
 * parseVersion('v1.2')                      // { major: 1, minor: 2, patch: null, tail: null }
 * parseVersion('ver-1.2.3')                 // { major: 1, minor: 2, patch: 3, tail: null }
 * parseVersion('version.1.2.3.4')           // { major: 1, minor: 2, patch: 3, tail: '4' }
 * parseVersion('0.0.0.0')                   // { major: 0, minor: 0, patch: 0, tail: '0' }
 * parseVersion('0-0')                       // { major: 0, minor: null, patch: null, tail: '0' }
 * parseVersion('V2-rc1')                    // { major: 2, minor: null, patch: null, tail: 'rc1' }
 * parseVersion('v.1.2+rc1')                 // { major: 1, minor: 2, patch: null, tail: 'rc1' }
 * parseVersion('VERSION_1.2-3+rc2')         // { major: 1, minor: 2, patch: null, tail: '3+rc2' }
 * parseVersion('001.0003.00000002')         // { major: 1, minor: 3, patch: 2, tail: null }
 * parseVersion("\t v1.2.3\t-RC1\r\n \t")    // { major: 1, minor: 2, patch: 3, tail: 'RC1' }
 * parseVersion('v1 some-feature')           // { major: 1, minor: null, patch: null, tail: 'some-feature' }
 * parseVersion('ver1.2 some-feature')       // { major: 1, minor: 2, patch: null, tail: 'some-feature' }
 * parseVersion('version1.2.3 some-feature') // { major: 1, minor: 2, patch: 3, tail: 'some-feature' }
 * parseVersion('v1 2 some-feature')         // { major: 1, minor: null, patch: null, tail: '2-some-feature' }
 * parseVersion('1.')                        // { major: 1, minor: null, patch: null, tail: null }
 * parseVersion('1.2.')                      // { major: 1, minor: 2, patch: null, tail: null }
 * parseVersion('1.2.3-')                    // { major: 1, minor: 2, patch: 3, tail: null }
 * parseVersion('1.2.3 ')                    // { major: 1, minor: 2, patch: 3, tail: null }
 * parseVersion('1..2')                      // { major: 1, minor: null, patch: null, tail: '2' }
 * parseVersion('v1.2.3🚀')                  // { major: 1, minor: 2, patch: 3, tail: null }
 * parseVersion('version_1.2.3-beta.1+b.42') // { major: 1, minor: 2, patch: 3, tail: 'beta.1+b.42' }
 * parseVersion('v1.2/foo')                  // { major: 1, minor: 2, patch: null, tail: 'foo' }
 * parseVersion('1e5')                       // { major: 1, minor: null, patch: null, tail: 'e5' }
 * parseVersion('PR-1 ver1.2_RC-2-3-test')   // null
 * parseVersion('')                          // null
 * parseVersion('   ')                       // null
 * parseVersion('v')                         // null
 * parseVersion('foo')                       // null
 * ```
 */
export const parseVersion = (
  version: string
): {
  major: number
  minor: number | null
  patch: number | null
  tail: string | null
} | null => {
  const clear = version
    // drop whitespaces from both ends of the string
    .trim()
    // drop leading "version" prefixes
    .replace(/^(?:version|ver|v)[._\s-]?(?=\d)/i, '')
    // replace any non-alphanumeric characters (with some exceptions) with a dash
    .replace(/[^a-zA-Z0-9+_.-]+/g, '-')

  const groups = clear.match(/^(?<major>\d+)(\.(?<minor>\d+)(\.(?<patch>\d+))?)?(?<tail>.*)?$/)?.groups
  if (!groups) {
    return null
  }

  const parseNumber = (s?: string): number | null => {
    if (!s) {
      return null
    }

    const num = parseInt(s, 10)
    return Number.isFinite(num) ? num : null
  }

  return {
    major: parseNumber(groups.major) ?? 0,
    minor: parseNumber(groups.minor),
    patch: parseNumber(groups.patch),
    tail: groups.tail?.replace(/^[+_.-]+|[+_.-]+$/g, '') || null,
  }
}
