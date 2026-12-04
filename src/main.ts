import { info, setFailed, setOutput } from '@actions/core'
import { inputs, outputs } from './action.ts'
import { formatSlug, formatVersion } from './utils/format.ts'
import { commitHash, currentBranch, currentTag, isOnBranch, isOnTag, stepId } from './utils/github.ts'
import { renderTable } from './utils/table.ts'

try {
  const [isBranch, branchName] = [isOnBranch(), currentBranch()]

  outputs.isBranch.value = isBranch

  if (isBranch && branchName) {
    outputs.branchName.value = branchName
    outputs.branchNameSlug.value = formatSlug(branchName)
  }

  const [isTag, tagName] = [isOnTag(), currentTag()]

  outputs.isTag.value = isTag

  if (isTag && tagName) {
    outputs.tagName.value = tagName
    outputs.tagNameSlug.value = formatSlug(tagName)
  }

  const [full, short] = commitHash() ?? []

  if (full && short) {
    outputs.commitHash.value = full
    outputs.commitHashShort.value = short
  }

  const { major, minor, patch, semantic, slug } = formatVersion({
    tagOrBranch: isTag && tagName ? tagName : isBranch && branchName ? branchName : undefined,
    commitHash: short,
  })

  outputs.versionMajor.value = major
  outputs.versionMinor.value = minor
  outputs.versionPatch.value = patch
  outputs.versionSemantic.value = semantic
  outputs.version.value = slug

  const toSlug = inputs.toSlug

  if (toSlug) {
    outputs.slug.value = formatSlug(toSlug)
  }

  const activeOutputs = Object.values(outputs).filter(({ value }) => value !== null && value !== undefined)

  for (const { name, value } of activeOutputs) {
    setOutput(name, value)
  }

  const thisStepId = stepId() ?? '<this-step-id>'

  info(
    renderTable({
      head: ['Name', 'Description', 'How to use in your workflow', 'Value'],
      rows: activeOutputs.map(({ name, description, value }) => [
        name,
        description,
        `\${{ steps.${thisStepId}.outputs.${name} }}`,
        String(value),
      ]),
    })
  )
} catch (err) {
  setFailed(err instanceof Error ? err.message : String(err))
}
