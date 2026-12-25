"""Summarize raw native replays, counting only action/resonance (not later damage or refunds)."""
import hashlib
import json
from pathlib import Path

here = Path(__file__).resolve().parent
def read(path):
    return json.loads(path.read_text())
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
baseline = read(here / "baseline-all.json")
final = read(here / "final-all.json")
cold = read(here / "final-cold.json")
migration = read(here / "final-migration.json")
pages = read(here / "final-pages.json")

def activations(row):
    return row["procCountByMove"].get(f"set-{row['set']}:resonance", 0)

def eligible(rows):
    return sum(activations(row) for row in rows)

sets = {}
for key in ("hearth", "vigil", "gale", "reliquary", "astral", "breaker"):
    rows = [r for r in final["matrix"] if r["count"] == 4 and r["set"] == key]
    native = [r for r in final["native"] if r["count"] == 4 and r["set"] == key]
    sets[key] = dict(fourPieceClassActives={r["job"]: activations(r) for r in rows},
                     firedInClasses=sum(activations(r)>0 for r in rows),
                     fourPieceLabActives=eligible(rows),
                     fourPieceNativeFirstRoom={r["job"]: activations(r) for r in native})
    if any(r["count"]==5 and r["set"]==key for r in final["matrix"]):
        rows5 = [r for r in final["matrix"] if r["count"]==5 and r["set"]==key]
        sets[key]["fivePieceLaboratoryDeltas"] = {r["job"]: activations(r) - next(activations(a) for a in rows if a["job"]==r["job"]) for r in rows5}

result = {
    "algorithm": "action phase=resonance, matching four-piece move id, rather than sum of linked hits and secondary payments; natural room and controlled input lane kept separate.",
    "baseline": read(here.parent / "baseline-origin.json").get("baseline") or "04aff415159f268f750bf1aa7319176dcaf9958f",
    "frozenProduction": read(here.parent / "gates/frozen-production.json")["productionSHA256"],
    "inputs": {f:sha(here/f) for f in ["final-all.json","final-cold.json","final-migration.json","final-pages.json","baseline-all.json"]},
    "legacy": {"profiles":len(migration["profiles"]),"failures":migration["failures"],"outfits":len(pages["cases"]),"outfitFailures":pages["fail"]},
    "savedEffects":{"checks":len(cold["checks"]),"failures":cold["issues"],"doors":[{k:r[k] for k in ("mode","visibleComboAtClear","visibleComboNext","expected","clear","next","frozen","nextPending")} for r in cold["travel"]]},
    "sets":sets,
    "control": {
        "m6Actives":{k:eligible(baseline[k]) for k in ("matrix","neg","native")},
        "shortSets":{k:{"n":sum(r["count"]<4 for r in final[k]),"actives":eligible(r for r in final[k] if r["count"]<4)} for k in ("matrix","native")},
        "fourPieceWrongOrAbsentOpportunity":{"n":len(final["neg"]),"actives":eligible(final["neg"])},
    },
}
(here / "final-summary.json").write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n")
