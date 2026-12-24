/**
 * next/image → <img>.
 *
 * Every next/image usage in this app passes `unoptimized` (remote Giphy GIFs)
 * with plain `src/alt/width/height/className/loading/decoding`. A standard
 * `<img>` reproduces that exactly. `fill` (if ever introduced) maps to an
 * absolutely-positioned, object-cover image like Next's optimized fill mode.
 */
export default function Image({
  fill,
  priority,
  unoptimized,
  sizes,
  quality,
  placeholder,
  onLoad,
  onError,
  ...rest
}) {
  if (fill) {
    return (
      <img
        style={{ position: 'absolute', height: '100%', width: '100%', left: 0, top: 0, right: 0, bottom: 0, margin: 0, objectFit: 'cover' }}
        loading={priority ? undefined : 'lazy'}
        decoding="async"
        onLoad={onLoad}
        onError={onError}
        {...rest}
      />
    );
  }
  return <img loading={rest.loading ?? 'lazy'} decoding={rest.decoding ?? 'async'} {...rest} />;
}
