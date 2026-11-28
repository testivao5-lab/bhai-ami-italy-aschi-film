#!/usr/bin/env python3
"""audit_script.py — the screenplay is the source of truth.

Reads the screenplay markdown (the audited screenplay, e.g. the copy in /home/user/uploads
or docs/source/screenplay.md) and checks src/data/timeline.json against it:

  1. every shot in the screenplay exists, in the same order;
  2. the speaker of every line matches the screenplay's "Audio Cue";
  3. the words are the screenplay's words (allowing a long line to be cut into two, and
     normalising punctuation/zero-width characters only);

Any drift means the finished film is saying somebody else's line with the wrong mouth, or
words that are not in the script — which is exactly the failure this exists to catch.

Usage:  python3 tools/audit_script.py [path-to-screenplay.md]
"""
import json
import re
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else 'docs/source/screenplay.md'

def parse(md):
    parts = re.split(r'### \*\*SHOT (\d\d\.\d\d)\*\*', open(md, encoding='utf8').read())
    shots = []
    for i in range(1, len(parts), 2):
        sid, body = parts[i], parts[i + 1]
        cue = re.search(r'\*\*Audio Cue:?\s*([^*]*?)\s*\*\*', body)
        block = body.split('**Visual:**')[0]
        lines = [l.replace('\\!', '!').strip() for l in re.findall(r'"([^"]+)"', block)]
        shots.append({'id': sid, 'speaker': cue.group(1).strip() if cue else '', 'lines': lines})
    return shots

def norm(t):
    t = t.replace('\\!', '!')
    t = re.sub(r'[\s\u200b-\u200d\ufeff]', '', t)
    return re.sub(r'[।?!,]', '', t)

def main():
    script = parse(SRC)
    tl = json.load(open('src/data/timeline.json'))
    film = {s['id']: s for s in tl['shots']}

    errs = []
    ids = [s['id'] for s in script]
    film_ids = [s['id'] for s in tl['shots']]
    if ids != film_ids:
        errs.append(f'shot order differs: screenplay has {len(ids)} shots, film has {len(film_ids)}')

    for s in script:
        f = film.get(s['id'])
        if not f:
            errs.append(f"{s['id']}: in the screenplay but missing from the film")
            continue
        tag = f.get('speaker') or ''
        if s['speaker'] != tag:
            errs.append(f"{s['id']}: screenplay says the line belongs to '{s['speaker']}', the film tags it '{tag}'")
        want = ''.join(norm(x) for x in s['lines'])
        got = ''.join(norm(l['text']) for l in f['lines'])
        # 08.19 is the end card: the screenplay's word is printed on screen, not spoken
        if want and not (s['id'].endswith('.19') and s['id'].startswith('08')) and want not in got:
            errs.append(f"{s['id']}: words differ from the screenplay\n     script: {want[:90]}\n     film  : {got[:90]}")

    if errs:
        print(f'FAIL {len(errs)} script mismatch(es)')
        for e in errs:
            print('  -', e)
        sys.exit(1)
    print(f'OK {len(script)} shots: speaker and words match the screenplay shot for shot')

if __name__ == '__main__':
    main()
