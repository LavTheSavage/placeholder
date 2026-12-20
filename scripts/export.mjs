// The hosted site lazy-loads the awards. Inline a second, single-chunk build for file URLs.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { build } from 'vite'
const result = await build({
  logLevel: 'warn',
  build: {
    write: false,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const files = new Map(
  [result]
    .flat()
    .flatMap((group) => group.output)
    .map((item) => [item.fileName, item]),
)
function read(name, encoding = 'utf8') {
  const file = files.get(name)
  if (!file) throw Error('Missing build asset ' + name)
  return Buffer.from(file.type === 'chunk' ? file.code : file.source).toString(encoding)
}
let page = read('index.html')
const licenses = readdirSync('dist/licenses')
  .map((name) => name + '\n' + readFileSync('dist/licenses/' + name, 'utf8'))
  .join('\n\n')
page = page
  .replace(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/, (_, name) => {
    const css = read(name).replace(
      /url\(\.\/([^)]+\.woff2)\)/g,
      (_, asset) => 'url(data:font/woff2;base64,' + read('assets/' + asset, 'base64') + ')',
    )
    return '<style>' + css + '</style>'
  })
  .replace(
    /<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/,
    (_, file) =>
      '<script type="module">' + read(file).replace(/<\/script/gi, '<\\/script') + '</script>',
  )
if (
  /\.\/assets\//.test(page) ||
  !page.includes('data:font/woff2') ||
  [...files.values()].filter((f) => f.type === 'chunk').length !== 1
)
  throw Error('Standalone assets must be self contained')
const notices = licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
page = page.replace('</body>', () => '<pre hidden>' + notices + '</pre></body>')
writeFileSync('dist/DarePop.html', page)
writeFileSync('dist/DarePop-Practice.html', page.replace('<body>', '<body data-practice="true">'))
writeFileSync('dist/DarePop-Display.html', page.replace('<body>', '<body data-screen="true">'))
