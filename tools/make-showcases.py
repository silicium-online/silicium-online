#!/usr/bin/env python3
"""Writes public/showcases/index.json, the list of all showcases.

A web page can't list the files on the server. Has to be run after a showcase
has been added, changed, or removed.
"""
import json, pathlib

folder = pathlib.Path(__file__).resolve().parent.parent / 'public/showcases'
index = [{'id': rvm.stem,
          'manifest': json.loads((rvm / 'manifest.json').read_text()),
          'files': sorted(str(f.relative_to(rvm)) for f in rvm.rglob('*') if f.is_file() and not f.name.startswith('.'))}
         for rvm in sorted(folder.glob('*.rvm'))]
(folder / 'index.json').write_text(json.dumps(index, indent=1, ensure_ascii=False) + '\n')
print(', '.join(entry['id'] for entry in index))
