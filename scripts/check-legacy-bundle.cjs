const fs = require('node:fs')
const path = require('node:path')

const roots = process.argv.slice(2)
const targets = roots.length ? roots : ['.next/static', '.open-next/assets/_next/static']
const patterns = [
  { name: 'logical assignment (Chrome 85+)', regex: /(?:\|\|=|&&=|\?\?=)/ },
  { name: 'class static block (Chrome 94+)', regex: /\bstatic\s*\{/ },
  { name: 'private class field/method (Chrome 84+)', regex: /(?:^|[;{]\s*)#[A-Za-z_$][\w$]*\s*(?:=|;|\()/m },
]
let files = 0
const hits = []
function walk(dir) {
  if (!fs.existsSync(dir)) return
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(file)
    else if (entry.name.endsWith('.js')) {
      files++
      const source = fs.readFileSync(file, 'utf8')
      for (const pattern of patterns) {
        if (pattern.regex.test(source)) hits.push(`${file}: ${pattern.name}`)
      }
    }
  }
}
for (const target of targets) walk(path.resolve(target))
console.log(`legacy bundle scan: ${files} JS files, ${hits.length} newer-than-Chrome-80 syntax hits`)
for (const hit of hits) console.log(hit)
if (!files || hits.length) process.exit(1)
