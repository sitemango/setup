#!/usr/bin/env python3
"""Compare a TanStack SSR HTML file to a baseline stripped-text file.
Strips script/style/comments/tags + unescapes + collapses whitespace (same
method used for the landing parity proof), then reports the difflib ratio.
"""
import re, sys, html, difflib, io

def strip_to_text(raw):
    s = raw
    s = re.sub(r'(?is)<(script|style|noscript|template)[^>]*>.*?</\1>', ' ', s)
    s = re.sub(r'(?s)<!--.*?-->', ' ', s)
    s = re.sub(r'(?s)<[^>]+>', ' ', s)
    s = html.unescape(s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s

def compare(html_path, baseline_path):
    raw = open(html_path, encoding='utf-8', errors='replace').read()
    mine = strip_to_text(raw)
    base = strip_to_text(open(baseline_path, encoding='utf-8', errors='replace').read())
    ratio = difflib.SequenceMatcher(None, mine, base).ratio()
    print(f"{html_path}  vs  {baseline_path}")
    print(f"  mine={len(mine)} chars  base={len(base)} chars  ratio={ratio*100:.2f}%")
    if ratio < 0.995:
        sm = difflib.SequenceMatcher(None, base, mine)
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag != 'equal':
                print(f"  [{tag}] base[{i1}:{i2}]={base[i1:i2][:120]!r}  ->  mine[{j1}:{j2}]={mine[j1:j2][:120]!r}")
    return ratio

if __name__ == '__main__':
    # pairs passed as argv: (html, baseline) x N
    pairs = sys.argv[1:]
    rs = []
    for a, b in zip(pairs[0::2], pairs[1::2]):
        rs.append(compare(a, b))
    print(f"\nmin ratio: {min(rs)*100:.2f}%")
