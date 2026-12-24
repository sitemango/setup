/**
 * next/font/local → no-op font factory.
 *
 * Fonts are self-hosted through plain `@font-face` rules in `src/fonts.css`
 * (Geist, Geist Mono, Instrument Serif), which is what the design tokens
 * (`--font-body`, `--font-display`, `--font-outlier`) already resolve. The
 * next/font/local declarations are therefore replaced by CSS, and this shim
 * returns an empty className/style so the two layout files that called it
 * (app/layout.js, app/login/layout.js) keep their shape.
 */
export default function localFont(_options = {}) {
  return {
    className: '',
    style: {},
    weight: undefined,
    styleName: undefined,
    variable: undefined,
  };
}
