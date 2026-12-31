import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { watch } from 'node:fs'
import { createServer } from 'node:http'
import { giftPage } from './src/pier.js'
import { encode, starters } from './src/looks.js'

async function bundle() {
  const page = await readFile('src/page.html', 'utf8')
  const html = page.replace('/* dock styles */', await readFile('src/dock.css', 'utf8'))
  const license = await readFile('node_modules/three/LICENSE', 'utf8')
  // A saved gift uses the pristine markup, never a snapshot of the live
  // controls, local preferences, or previous recipient's note.
  const template=html.replace('<!-- bundle -->',()=>`<!-- Three.js\n${license}-->\n<!-- bundle -->`)
  const { outputFiles } = await build({
    entryPoints: ['src/main.js'], loader: { '.glsl': 'text', '.mp3': 'base64' },
    define: { __NOCTURNE_PAGE__: JSON.stringify(template) },
    bundle: true, write: false, minify: true, target: 'es2020'
  })
  // One portable document, including the Three.js license. No runtime fetches.
  const code = outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
  await mkdir('dist', { recursive: true })
  await writeFile('dist/index.html', template.replace('<!-- bundle -->', () =>
    `<script>${code}</script>`))
  if(process.argv.includes('--together')) {
    const sample=giftPage(template,code,encode(starters.Sam),'I saved you a seat. Stay for one more star?',{
      name:'Sam',mood:'curious',companion:{code:encode(starters.Lou),name:'Lou',mood:'playful'},
      pose:'hands',lantern:true
    })
    await writeFile('dist/Together.html',sample)
  }
}
await bundle()
if (process.argv.includes('--watch')) {
  watch('src', { recursive: true }, () => bundle().catch(console.error))
  createServer(async (_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    res.end(await readFile('dist/index.html'))
  }).listen(3000, '0.0.0.0', () => console.log('Nocturne on port 3000'))
}
