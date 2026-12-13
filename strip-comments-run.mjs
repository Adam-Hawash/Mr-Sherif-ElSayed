import { transform } from "/home/z/esbuildkit/node_modules/esbuild/lib/main.js"
import { execSync } from 'node:child_process'
import fs from 'fs'

const PROTECT = /^\s*\/\/\s*(@ts-nocheck|@ts-ignore|@ts-expect-error|eslint-disable|biome-ignore|prettier-ignore)/
const files = execSync("git ls-files '*.ts' '*.tsx'", { encoding: 'utf8' })
  .split('\n').filter(Boolean)
  .filter(f => fs.existsSync(f) && fs.statSync(f).isFile())

let changed = 0, failed = 0
for (const f of files) {
  try {
    const src = fs.readFileSync(f, 'utf8')
    const keep = []
    for (const line of src.split('\n')) if (PROTECT.test(line)) keep.push(line.trim())
    const loader = f.endsWith('.tsx') ? 'tsx' : 'ts'
    const out = await transform(src, {
      loader,
      jsx: 'preserve',
      legalComments: 'none',
      tsconfigRaw: { compilerOptions: { jsx: 'preserve', target: 'es2020' } },
    })
    let final = out.code
    if (keep.length) {
      const directives = keep.filter(k => k.includes('@ts-nocheck') || k.includes('@ts-ignore') || k.includes('@ts-expect-error'))
      const eslints = keep.filter(k => !directives.includes(k))
      const prefix = [...new Set([...directives, ...eslints])].join('\n') + '\n'
      if (!/^\s*\/\/\s*@(ts-nocheck|ts-ignore|ts-expect-error|eslint-disable)/.test(final)) {
        final = prefix + final
      }
    }
    if (final !== src) {
      fs.writeFileSync(f, final)
      changed++
    }
  } catch (e) {
    failed++
    console.log('FAIL', f, e.message?.slice(0, 120))
  }
}
console.log(`stripped=${changed} failed=${failed} total=${files.length}`)
