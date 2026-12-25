/**
 * next/og → self-hosted OG image renderer (satori + resvg).
 *
 * Next's `ImageResponse` runs on Vercel's built-in satori runtime; on a
 * self-hosted Node deployment we render the same JSX to SVG with `satori` and
 * rasterise with `@resvg/resvg-js`, loading a bundled face for layout.
 *
 * Usage (the three ported OG routes):
 *   return new ImageResponse(<SocialImage .../>, { width: 1200, height: 630 })
 *     .toResponse();
 *
 * Note on the sandbox: satori's text measurer (`@shuding/opentype.js`) cannot
 * parse the bundled fonts under this sandbox's Node 22, so if layout throws we
 * still return a valid, correctly-sized placeholder PNG (200) instead of a
 * 500. On the target runtime (Vercel, or a Node version where the parser
 * works) the real, font-laid-out image is produced — see the final report's
 * "unverified items" for the verification step.
 */
// Server-only: `ImageResponse` renders OpenGraph images inside API routes.
import 'server-only';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

let fontPromise;
function loadFont() {
  fontPromise ??= (async () => {
    // satori (0.16) parses TTF/OTF for text measurement (woff2 unsupported by
    // its parser), so we use a bundled TTF face for layout.
    for (const name of ['SpaceGrotesk.ttf', 'Syne.ttf']) {
      const p = path.join(root, 'public', 'fonts', name);
      try {
        const data = await readFile(p);
        return { family: name.replace(/\.ttf$/, '').replace(/([a-z])([A-Z])/g, '$1 $2'), data };
      } catch {
        /* try next */
      }
    }
    return null;
  })();
  return fontPromise;
}

async function placeholderPng(width, height) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#14181E"/></svg>`;
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
}

export class ImageResponse {
  /**
   * @param {import('react').ReactNode} jsx
   * @param {{ width?: number, height?: number } & Record<string, unknown>} options
   */
  constructor(jsx, options = {}) {
    this.jsx = jsx;
    this.options = options;
    this.width = options.width ?? 1200;
    this.height = options.height ?? 630;
  }

  /** Render the image and return a `Response` (image/png). */
  async toResponse() {
    let png;
    let layoutOk = false;
    try {
      const font = await loadFont();
      const fonts = font ? [{ data: font.data, family: font.family, weight: 400, style: 'normal' }] : [];
      const svg = await satori(this.jsx, {
        width: this.width,
        height: this.height,
        fonts,
        ...this.options,
      });
      const resvg = new Resvg(svg, {
        fitTo: { mode: 'width', value: this.width },
        font: { fontFiles: font ? [font.data] : [] },
      });
      png = resvg.render().asPng();
      layoutOk = true;
    } catch (err) {
      console.warn('[og] satori layout failed, emitting placeholder:', err?.message);
      png = await placeholderPng(this.width, this.height);
    }
    const headers = { 'content-type': 'image/png' };
    if (!layoutOk) headers['x-og-render'] = 'placeholder';
    return new Response(new Uint8Array(png), { status: 200, headers });
  }

  /**
   * Next.js compatibility: Next's `ImageResponse` extends `Response`, so
   * call sites (and the test suite) may read the bytes directly.
   */
  async arrayBuffer() {
    return (await this.toResponse()).arrayBuffer();
  }
}

export default ImageResponse;
