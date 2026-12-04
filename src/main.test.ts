import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

describe('main', () => {
  test('runs action, sets outputs, and prints summary table', async (t) => {
    const envKeys = [
      'GITHUB_ACTION',
      'GITHUB_EVENT_NAME',
      'GITHUB_EVENT_PATH',
      'GITHUB_HEAD_REF',
      'GITHUB_OUTPUT',
      'GITHUB_REF',
      'GITHUB_REF_TYPE',
      'GITHUB_SHA',
      'INPUT_TO-SLUG',
    ] as const
    const savedEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]))

    t.after(() => {
      for (const key of envKeys) {
        if (savedEnv[key] === undefined) {
          delete process.env[key]
        } else {
          process.env[key] = savedEnv[key]
        }
      }
    })

    for (const key of envKeys) {
      delete process.env[key]
    }

    process.env.GITHUB_REF = 'refs/heads/main'
    process.env.GITHUB_REF_TYPE = 'branch'
    process.env.GITHUB_SHA = 'ffac537e6cbbf934b08745a378932722df287a53'
    process.env['INPUT_TO-SLUG'] = 'Hello World'

    let stdout = ''
    t.mock.method(process.stdout, 'write', (chunk: string | Uint8Array) => {
      stdout += String(chunk)
      return true
    })

    await import('./main.ts')
    const { outputs } = await import('./action.ts')

    assert.strictEqual(process.exitCode, undefined)
    assert.strictEqual(outputs.isBranch.value, true)
    assert.strictEqual(outputs.branchName.value, 'main')
    assert.strictEqual(outputs.slug.value, 'hello-world')
    assert.ok(stdout.includes('::set-output name=is-branch::true'))
    assert.ok(stdout.includes('How to use in your workflow'))
  })
})
