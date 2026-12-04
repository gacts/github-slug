import slugify from 'slugify'
import { parseVersion } from './parser.ts'

const SLUG_REGEX = /[._/()#+]/g

/**
 * Slugify a string using `-` as a separator.
 *
 * @example
 * ```javascript
 * formatSlug('foo')                                  // 'foo'
 * formatSlug('feature/Fix-Something')                // 'feature-fix-something'
 * formatSlug("\n\r foo/bar_1.2.3(aaa_bbb)\t")        // 'foo-bar-1-2-3-aaa-bbb'
 * formatSlug(" Foo_bar--_--baz V1.2.3 %_#$ \t\n\r ") // 'foo-bar-baz-v1-2-3-percent-dollar'
 * formatSlug('v1.2.3-RC1+build.42')                  // 'v1-2-3-rc1-build-42'
 * formatSlug('')                                     // ''
 * formatSlug('^*()_=+\\/?~`@;:\'"')                  // ''
 * ```
 */
export const formatSlug = (s: string): string =>
  slugify(s.replace(SLUG_REGEX, '-'), { replacement: '-', lower: true, strict: true })

/**
 * Extract and format version components from a tag/branch name, falling back to a short commit
 * hash or `undefined-version`.
 */
export const formatVersion = ({
  tagOrBranch,
  commitHash,
}: {
  tagOrBranch?: string | null
  commitHash?: string | null
}): {
  major: number
  minor: number
  patch: number
  slug: string
  semantic: string
} => {
  const unknown = 'undefined-version'

  if (tagOrBranch && tagOrBranch.trim() !== '') {
    const parsed = parseVersion(tagOrBranch)
    if (!parsed) {
      const slugged = formatSlug(tagOrBranch)
      const slug = slugged === '' ? unknown : slugged

      // invalid tag or branch name
      return {
        major: 0,
        minor: 0,
        patch: 0,
        slug,
        semantic: `0.0.0-${slug}`,
      }
    }

    const major = parsed.major
    const minor = parsed.minor ?? 0
    const patch = parsed.patch ?? 0
    const tailSlug = parsed.tail ? formatSlug(parsed.tail) : ''
    const tail = tailSlug ? '-' + tailSlug : ''

    return {
      major,
      minor,
      patch,
      slug: [parsed.major, parsed.minor, parsed.patch].filter((v) => v !== null).join('.') + tail,
      semantic: `${major}.${minor}.${patch}${tail}`,
    }
  }

  if (commitHash && commitHash.trim() !== '') {
    const slugged = formatSlug(commitHash.trim().slice(0, 7)) // force the short commit hash form
    const slug = slugged === '' ? unknown : slugged

    return {
      major: 0,
      minor: 0,
      patch: 0,
      slug,
      semantic: `0.0.0-${slug}`,
    }
  }

  return {
    major: 0,
    minor: 0,
    patch: 0,
    slug: unknown,
    semantic: `0.0.0-${unknown}`,
  }
}
