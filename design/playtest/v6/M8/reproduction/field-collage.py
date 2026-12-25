"""Combine the native Chrome captures without moving or replacing their contents."""
from pathlib import Path
from PIL import Image,ImageDraw
from json import loads
from hashlib import sha256
root=Path(__file__).resolve().parents[1]
shots=['company-cover-active','company-yield-active','company-bow-loose-active','aid-active','town-sanctuary']
panel=Image.new('RGB',(1000,5*310+34),'#12171d');draw=ImageDraw.Draw(panel)
draw.text((12,9),'M7 build | M8 build : fixed camera and retained checkpoint, browser capture',fill='#efe4be')
for row,shot in enumerate(shots):
 for col,variant in enumerate(('before','after')):
  im=Image.open(root/('field-'+variant)/(shot+'.jpg'));im.thumbnail((493,279))
  x=4+col*500;y=34+row*310;panel.paste(im,(x,y+18));draw.text((x+2,y+2),variant+' / '+shot,fill='#d6d8db')
panel.save(root/'field-comparison.jpg',quality=90)
for mode in ('both','explore'):
 old,now=[loads((root/'gates'/f'marshal-{v}-{mode}.json').read_text()) for v in ('base','final')]
 def ident(v):return v['difficulty'],v['army'],v['job'],v['policy']
 a,b=old['runs'],now['runs']; assert list(map(ident,a))==list(map(ident,b))
 for x,y in zip(a,b):
  if x['difficulty']!='standard':assert x==y,(x,y)
 for d in sorted({k['difficulty'] for k in b}):
  for policy in ('attack','defend'):
   rows=lambda r:[v for v in r if v['difficulty']==d and v['policy']==policy]
   left,right=rows(a),rows(b); assert len(left)==len(right)==42
   wins=lambda r:sum(v['win'] for v in r);mean=lambda k:sum(v[k] for v in right)/len(right)
   if d!='explore':
    assert (.20<=wins(right)/42<=.38) if policy=='attack' else (.75<=wins(right)/42<=.92 and .20<=mean('frameInjury')<=.45)
    assert 40<=mean('activeSeconds')<=75
   print(d,policy,'wins',wins(left),'->',wins(right),'/',len(right),'mean active seconds %.2f, frame injury %.4f'%(mean('activeSeconds'),mean('frameInjury')))
