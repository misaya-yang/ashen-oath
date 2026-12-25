"""Keep native numeric arrays as one record per line; preserve every JSON value and array order."""
from pathlib import Path
import json
P=Path(__file__).resolve().parents[1];compact=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
def compact_rows(x,level=0,field=''):
 space=' '*(level+1);end=' '*level
 if isinstance(x,dict):
  if level>3:return compact(x)
  return '{\n'+',\n'.join(space+compact(k)+':'+compact_rows(v,level+1,k) for k,v in x.items())+'\n'+end+'}'
 if isinstance(x,list):
  if field=='rows':return '[\n'+',\n'.join(space+compact_rows(v,level+1) for v in x)+'\n'+end+']'
  if len(x)>5 or field in {'events','snapshots','samples','journey','actions','log'}:return '[\n'+',\n'.join(space+compact(v) for v in x)+'\n'+end+']'
 return compact(x)
for group in ['company','boss','endless']:
 for version in ['before','after']:
  file=P/(group+'-'+version)/'run.json';val=json.loads(file.read_text());text=compact_rows(val)+'\n';assert json.loads(text)==val;file.write_text(text)
