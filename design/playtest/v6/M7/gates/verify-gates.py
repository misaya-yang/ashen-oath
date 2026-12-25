"""Recheck M7 using archived raw Vitest reports, without executing or updating the game.

    python3 design/playtest/v6/M7/gates/verify-gates.py
    npm test -- --maxWorkers=1 --reporter=json --outputFile=/tmp/ashen-live-suite.json
    python3 design/playtest/v6/M7/gates/verify-gates.py --candidate /tmp/ashen-live-suite.json

A still-failing legacy case is never made green by this script; Vitest remains authoritative.
"""
import argparse
from collections import Counter
from gzip import decompress
from hashlib import sha256
from pathlib import Path
import json

HERE = Path(__file__).resolve().parent
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--candidate', type=Path, default=HERE/'working-full-vitest.json.gz')
p.add_argument('--check-built-entry', action='store_true', help='verify the locally built production entry is the frozen M7 one')
args = p.parse_args()

def read(path):
    data = path.read_bytes()
    return json.loads(decompress(data) if data.startswith(b'\x1f\x8b') else data)

def assertions(report):
    cases = {}
    for f in report['testResults']:
        path = f['name'].replace('\\','/').rsplit('/tests/',1)[-1].removeprefix('tests/')
        n = Counter()
        for t in f['assertionResults']:
            title = t['fullName']; n[title] += 1
            cases[(path,title,n[title])] = t['status']
    return cases

basepath = HERE/'baseline-full-vitest.json.gz'
assert sha256(basepath.read_bytes()).hexdigest() == read(HERE/'baseline-provenance.json')['gzipSHA256']
raw = read(args.candidate)
base, fresh = assertions(read(basepath)), assertions(raw)
rename = {}
for row in read(HERE/'legacy-links-migrations.json'):
    file = row['file'].removeprefix('tests/')
    old, new = (file,row['oldName'],1),(file,row['newName'],1)
    assert old in base and old not in fresh and new in fresh and new not in base, row
    assert base[old] == fresh[new] == 'passed' and old not in rename and new not in rename.values(), row
    rename[old] = new
assert len(rename)==5
matches = {rename.get(k,k):v for k,v in base.items()}
absent = set(matches)-set(fresh)
lost = {k:(v,fresh.get(k)) for k,v in matches.items() if v=='passed' and v !=fresh.get(k)}
newbad = {k for k,v in fresh.items() if v=='failed' and matches.get(k)!='failed'}
newskip = {k for k,v in fresh.items() if v in ('pending','skipped') and matches.get(k) not in ('pending','skipped')}
fixed = {k for k,v in matches.items() if v=='failed' and fresh.get(k)=='passed'}
summary = dict(total=raw['numTotalTests'],passed=raw['numPassedTests'],failed=raw['numFailedTests'],skipped=raw['numPendingTests'],files=len(raw['testResults']),failedFiles=sum(f['status']=='failed' for f in raw['testResults']))
d = read(HERE/'suite-delta.json')
assert summary==d['workingTree'],(summary,d['workingTree'])
for mine, key in [(absent,'removedCases'),(lost,'previousPassingRegressions'),(newbad,'newlyIntroducedFailingCases'),(newskip,'newlySkipped'),(fixed,'fixedTests')]:
    archived={(v['file'].removeprefix('tests/'),v['title'],v['instance']) for v in d[key]}
    assert set(mine)==archived,(key,({*mine}^archived))
assert not (absent or lost or newbad or newskip), 'There are still unexplained regressions or removals.'
def payload(one):
    return {k:v for k,v in read(HERE/one).items() if k != 'baseCommit'}
doc = read(HERE/'same-bytes-during-docs.json')
assert doc['baseline']==read(HERE/'baseline-provenance.json')['commit']
assert doc['before']==read(HERE/'frozen-inputs.json')['baseCommit']
assert doc['after']==read(HERE/'frozen-inputs-after.json')['baseCommit']
assert doc['committedPathsBetween']==['docs/v6/M9-ENEMY-COMBAT-POLISH.md']
assert payload('frozen-inputs.json')==payload('frozen-inputs-after.json')
assert payload('frozen-production.json')==payload('frozen-production-after.json')==payload('frozen-production-test-start.json')
if args.check_built_entry:
    info=read(HERE/'environment.json')
    entry=HERE.parents[4]/info['productionEntry']
    assert sha256(entry.read_bytes()).hexdigest()==info['productionEntrySHA256'],entry
print(f"{summary['files']} files; {summary['passed']} passed; {summary['failed']} failed; {summary['skipped']} skipped. "
      f"{len(rename)} explicit before/after names; {len(fixed)} former failures fixed; 0 regressions/deletions/new skips.")
