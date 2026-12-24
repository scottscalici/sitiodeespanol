import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// A phone reads a Home Screen icon and its name from the page's HTML, so Comida
// con Cultura needs its own file at /comida/. It is a copy of index.html with
// only these lines changed, made at the end of every build.
const COMIDA = [
  ['<title>The Spanish Gym</title>', '<title>Comida con Cultura</title>'],
  // use-credentials: without it the file is refused on the password-protected preview.
  ['href="/manifest.webmanifest"', 'href="/comida/manifest.webmanifest" crossorigin="use-credentials"'],
  ['name="theme-color" content="#4f46e5"', 'name="theme-color" content="#020617"'],
  ['href="/apple-touch-icon.png"', 'href="/comida/icon-180.png"'],
  ['content="Spanish Gym"', 'content="Comida"'],
  // Chrome offers to install the page before React has loaded; keep the offer for InstallPage.jsx.
  ['</head>', `  <script>
      addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.comidaInstall = e; dispatchEvent(new Event('comida-install')); });
    </script>
  </head>`],
]
const comidaPage = () => {
  let outDir
  return {
    name: 'comida-page',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir) },
    closeBundle() {
      let html = readFileSync(resolve(outDir, 'index.html'), 'utf8')
      for (const [from, to] of COMIDA) {
        if (html.split(from).length !== 2) throw new Error(`comida-page: "${from}" must be in index.html exactly once`)
        html = html.replace(from, () => to)
      }
      mkdirSync(resolve(outDir, 'comida'), { recursive: true })
      writeFileSync(resolve(outDir, 'comida/index.html'), html)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), comidaPage()],
})
