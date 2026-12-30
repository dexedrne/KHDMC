"""Generate the offline index from a trusted checkout of the PC reconstruction tools."""
import json
from pathlib import Path
import subprocess
import sys

revision = '57958d69958b0c374ad3bae23b57581db7d814fc'
repo = Path(sys.argv[1]).resolve()
if subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip() != revision:
    sys.exit('Use catalog source revision ' + revision)
sys.path.insert(0, str(repo / 'tools'))
from project import inventory, catalog
from battle import TABLES
from config.preset import ACTORS, MODEL, RANKS, RECOVERY
from enemy import SITES

base = catalog('docs/inventory/baseline.tsv')
files = {p: [int(v['bytes']), v['sha256'], base[p]['writer']] for p, v in inventory().items()}
actors = {}
for path, a in ACTORS.items():
    if a['category'] != 'enemy':
        continue
    sites = SITES[a['routine_group']]
    actors[path] = dict(ids=a['object_ids'], ordinal=int(a['ordinal']), helper=int(a['helper_pc']),
                        branches=[[int(s['branch_pc']), s['action'], s['matching_arm']] for s in sites])
# Headerless enemy levels, 6 words per row. Preserve the last word.
tables = dict(TABLES, lvpm=[12, {"HpPercent": [0, "<H"], "Strength": [2, "<H"], "Defense": [4, "<H"],
                              "MaxStrength": [6, "<H"], "MinStrength": [8, "<H"]}])
data = dict(files=files, tables=tables, actors=actors, style=MODEL, ranks=RANKS, recovery=RECOVERY)
# One inventory entry per line keeps hash and size changes easy to review.
print('const COMBAT_DATA = {')
for name, value in data.items():
    if isinstance(value, dict):
        print(f'  {name}: {{')
        for key, item in value.items():
            print(f'    {json.dumps(key)}: {json.dumps(item)},')
        print('  },')
    else:
        print(f'  {name}: {json.dumps(value)},')
print('};')
print('if (typeof module !== "undefined") module.exports = COMBAT_DATA;')
