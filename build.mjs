import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { watch } from 'node:fs'
import { createServer } from 'node:http'

async function bundle() {
  const { outputFiles } = await build({
    entryPoints: ['src/main.js'], loader: { '.glsl': 'text', '.mp3': 'base64' },
    bundle: true, write: false, minify: true, target: 'es2020'
  })
  const page = await readFile('src/page.html', 'utf8')
  const html = page.replace('/* dock styles */', await readFile('src/dock.css', 'utf8'))
  const license = await readFile('node_modules/three/LICENSE', 'utf8')
  // One portable document, including the Three.js license. No runtime fetches.
  const code = outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
  await mkdir('dist', { recursive: true })
  await writeFile('dist/index.html', html.replace('<!-- bundle -->', () =>
    `<!-- Three.js\n${license}-->\n<script>${code}</script>`))
}
await bundle()
if (process.argv.includes('--watch')) {
  watch('src', { recursive: true }, () => bundle().catch(console.error))
  createServer(async (_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    res.end(await readFile('dist/index.html'))
  }).listen(3000, '0.0.0.0', () => console.log('Nocturne on port 3000'))
}
