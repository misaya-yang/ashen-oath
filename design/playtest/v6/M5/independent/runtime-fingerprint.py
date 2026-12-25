#!/usr/bin/env python3
"""Content-only provenance for genuinely frozen CHUNKS of gameplay code: incl. ward, rout, night AI/data, save migration. Never change the audited src tree."""
from pathlib import Path
import argparse, hashlib, json
D=Path(__file__).resolve().parent
p=argparse.ArgumentParser();p.add_argument('snapshot',type=Path);p.add_argument('output_label',choices=('candidate-final','baseline-m4'));p.add_argument('--verify',action='store_true');a=p.parse_args()
s=a.snapshot.resolve(strict=True);base=s/'src';assert base.is_dir();H=lambda b:hashlib.sha256(b).hexdigest();items={str(f.relative_to(s)):H(f.read_bytes()) for f in sorted(base.rglob('*')) if f.is_file()};assert len(items)>90
manifest={**{'treeSha256':H(''.join((k+'\0'+v+'\n') for k,v in items.items()).encode()),'files':len(items),'hashMethod':'sha256 of lexicographically sorted relative file-path, NUL, 64 hex sha256, newline; src/ only (prod TS/TSX/JSON/CSS, no file mtime or executable permissions).','alwaysIncluded':['src/data/combatBalance.ts','src/data/regionalEncounters.ts','src/data/nightHunts.ts','src/game/combat/CombatSystem.ts','src/domain/Campaign.ts','src/game/ai/nightChief.ts','src/game/vfx/warningForecast.ts']},'perFileSha256':items};assert all(n in items for n in manifest['alwaysIncluded'])
if a.output_label=='candidate-final':assert 'src/game/combat/wardDiscipline.ts' in items
out=D/(a.output_label+'-source-tree.json');text=json.dumps(manifest,ensure_ascii=False,indent=1)+'\n'
if a.verify or out.exists():assert out.read_text()==text, 'source changed since frozen manifest: DO NOT release original results'
else:out.write_text(text)
print(a.output_label,manifest['files'],'source files',manifest['treeSha256'])
