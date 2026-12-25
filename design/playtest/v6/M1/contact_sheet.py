"""Compare unaltered captures. Scale entire frames, never crop, recolor or replace regions."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
ROOT=Path(__file__).resolve().parent
FG='#f6f1e9'; MUTED='#b4b7be'; STROKE='#36383b'; ACC='#e5b977'; BG='#171819'
def font(size,heavy=False):
    options=['/System/Library/Fonts/HelveticaNeue.ttc','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','DejaVuSans.ttf']
    for path in options:
        try:return ImageFont.truetype(path,size,index=1 if heavy and path.endswith('.ttc') else 0)
        except OSError:continue
    return ImageFont.load_default()
def sheet(filename,title,sub,rows):
    # One full frame per cell. The source filenames also serve as an exact data key.
    dims=Image.open(ROOT/('before-'+rows[0][0]+'.jpg')).size
    w=800 if dims[0]>dims[1] else 390
    h=round(dims[1]*w/dims[0]);gap=10;pad=22;header=93;line=30
    canvas=Image.new('RGB',(2*pad+2*w+gap,header+len(rows)*(h+line+gap)+pad),BG);d=ImageDraw.Draw(canvas)
    d.text((pad,11),title,font=font(27,True),fill=FG);d.text((pad,44),sub,font=font(15),fill=MUTED)
    d.text((pad,70),'BEFORE  /  9c0f1c4',font=font(15,True),fill=MUTED);d.text((pad+w+gap,70),'AFTER  /  V6-M1',font=font(15,True),fill=ACC)
    for i,(key,label) in enumerate(rows):
        y=header+i*(h+line+gap)
        for j,phase in enumerate(('before','after')):
            src=Image.open(ROOT/f'{phase}-{key}.jpg').convert('RGB');assert src.size==dims
            at=(pad+j*(w+gap),y);canvas.paste(src.resize((w,h),Image.Resampling.LANCZOS),at);d.rectangle([at,(at[0]+w-1,at[1]+h-1)],outline=STROKE)
        d.text((pad,y+h+4),label,font=font(14),fill=FG)
    canvas.save(ROOT/filename,quality=90,optimize=True)
sheet('desktop-comparison.jpg','01 / Desktop combat','1280 x 720 Chromium input captures; identical guardian, route and normal attack.', [('desktop-vault-input','01   Vault / first room  /  walk, then light attack'),('desktop-training-input','02   Training / guardian  /  walk, then light attack')])
sheet('portrait-comparison.jpg','02 / Portrait combat','390 x 844 Chromium touch emulation; full viewport, no image crop.', [('portrait-vault-input','01   Vault / light attack from the real touch control'),('portrait-training-input','02   Training / same guardian and gesture')])
sheet('title-comparison.jpg','03 / A new journey','Fresh save, title loaded from the same local production origin.', [('desktop-title','01   Title / no story or vault progress present')])
def town_sheet():
    scenes=[('story','01   Main journey / selected region'),('bounty','02   Bounty board / selected army'),('delves','03   Delves / daily circuit')]
    if not all((ROOT/('town-'+key+'.jpg')).exists() for key,_ in scenes): return
    width,height=800,450;can=Image.new('RGB',(2*22+width,80+3*(height+33)+18),BG);d=ImageDraw.Draw(can)
    d.text((22,14),'04 / Choose an expedition',font=font(27,True),fill=FG)
    d.text((22,51),'Same local v2 save; public map tabs, no in-game commands.',font=font(15),fill=MUTED)
    for i,(key,label) in enumerate(scenes):
        im=Image.open(ROOT/('town-'+key+'.jpg')).convert('RGB');assert im.size==(1280,720)
        y=80+i*(height+33);can.paste(im.resize((width,height),Image.Resampling.LANCZOS),(22,y))
        d.text((22,y+height+4),label,font=font(14),fill=ACC)
    can.save(ROOT/'town-comparison.jpg',quality=90,optimize=True)
town_sheet()
