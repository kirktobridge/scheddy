// Resolve the app's Tailwind colour tokens per theme and compute WCAG contrast.
// Shared by tests that check colours against the real theme (B-81, B-85).

// No Node typings in the project: untyped dynamic import, as in darkTheme.test.ts.
const fsModule = 'node:fs'
const { readFileSync } = await import(/* @vite-ignore */ fsModule)

// Light: Tailwind's theme, then index.css `@theme static` (the app's `ash-*` and
// `brand-*` scales, B-110) and `:root`. Dark: that, then index.css `.dark`.
const vars = (css: string) => Object.fromEntries([...css.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
const themeCss: string = readFileSync(new URL('../../node_modules/tailwindcss/theme.css', import.meta.url), 'utf8')
const appCss: string = readFileSync(new URL('../../src/index.css', import.meta.url), 'utf8')
const block = (sel: string) =>
  [...appCss.matchAll(/(:root|\.dark|@theme static)\s*\{([^}]*)\}/g)].filter((m) => m[1] === sel).map((m) => vars(m[2]))
export const light: Record<string, string> = Object.assign({}, vars(themeCss), ...block('@theme static'), ...block(':root'))
export const dark: Record<string, string> = Object.assign({}, light, ...block('.dark'))

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
/** Relative luminance of a CSS colour (hex or oklch). */
export function luminance(css: string): number {
  let rgb: number[]
  if (css.startsWith('#')) {
    const h = css.length === 4 ? [...css.slice(1)].map((c) => c + c).join('') : css.slice(1)
    rgb = [0, 2, 4].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255))
  } else {
    const m = css.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/)
    if (!m) throw new Error(`unparsed colour ${css}`)
    const L = Number(m[1]) / 100
    const C = Number(m[2])
    const h = (Number(m[3]) * Math.PI) / 180
    const a = C * Math.cos(h)
    const b = C * Math.sin(h)
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
    rgb = [
      4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
    ].map((v) => Math.min(1, Math.max(0, v)))
  }
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}
export const contrast = (x: string, y: string) => {
  const [a, b] = [luminance(x), luminance(y)].sort((p, q) => q - p)
  return (a + 0.05) / (b + 0.05)
}
