"""Non-browser EGL pbuffer test, genuine production fragment source, original cel; no game, window, network or GPU device needed."""
import argparse,ctypes as ct,glob,hashlib,json,os,re,subprocess
from pathlib import Path
import numpy as np
from PIL import Image
ap=argparse.ArgumentParser();ap.add_argument('--egl-dir');ap.add_argument('--report');args=ap.parse_args()
root=Path.cwd()
if args.egl_dir: L=Path(args.egl_dir)
else: L=next(Path('~/Library/Caches/ms-playwright').expanduser().glob('*/*/*.app/Contents/Frameworks/*framework/Versions/Current/Libraries/libEGL.dylib')).parent
os.environ['VK_ICD_FILENAMES']=str(L/'vk_swiftshader_icd.json')
egl=ct.CDLL(str(L/'libEGL.dylib'),mode=ct.RTLD_GLOBAL);gles=ct.CDLL(str(L/'libGLESv2.dylib'),mode=ct.RTLD_GLOBAL)
I=ct.c_int;U=ct.c_uint;F=ct.c_float; V=ct.c_void_p;S=ct.c_char_p;pi=ct.POINTER(I);pu=ct.POINTER(U)
def fn(lib,n,r,*args):
 f=getattr(lib,n);f.argtypes=list(args);f.restype=r;return f
get=fn(egl,'eglGetProcAddress',V,S)
def gl(n,r,*a): return fn(gles,'gl'+n,r,*a)
def arr(*xs): return (I*len(xs))(*xs)
def eglf(n,r,*a): return fn(egl,'egl'+n,r,*a)
platform=ct.CFUNCTYPE(V,U,V,pi)(get(b'eglGetPlatformDisplayEXT'))
D=platform(0x3202,None,arr(0x3203,0x3450,0x3209,0x3487,0x3038))
maj=I();mi=I();assert eglf('Initialize',U,V,pi,pi)(D,ct.byref(maj),ct.byref(mi))
assert eglf('BindAPI',U,U)(0x30a0)
conf=V();num=I();assert eglf('ChooseConfig',U,V,pi,ct.POINTER(V),I,pi)(D,arr(0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3033,1,0x3040,4,0x3038),ct.byref(conf),1,ct.byref(num)) and num.value
size=280
surface=eglf('CreatePbufferSurface',V,V,V,pi)(D,conf,arr(0x3057,size,0x3056,size,0x3038))
context=eglf('CreateContext',V,V,V,V,pi)(D,conf,None,arr(0x3098,2,0x3038));assert surface and context
assert eglf('MakeCurrent',U,V,V,V,V)(D,surface,surface,context)
GLgetstring=gl('GetString',S,U)
renderer=GLgetstring(0x1f01).decode(); GLerror=gl('GetError',U)
rim=re.search(r'const rimFragment=`(.*?)`;',Path('src/game/rendering/actorRim.ts').read_text(),re.S).group(1)
vertex=subprocess.check_output(['node','-p',"require('./node_modules/phaser/src/renderer/webgl/shaders/Multi-vert')"]).decode()
vertex=re.sub(r'^\s*#pragma phaserTemplate\([^\n]*\)\s*$', '',vertex,flags=re.M)
def shader(kind,source):
 q=gl('CreateShader',U,U)(kind); s=ct.c_char_p(source.encode());gl('ShaderSource',None,U,I,ct.POINTER(S),pi)(q,1,ct.byref(s),None);gl('CompileShader',None,U)(q)
 ok=I();gl('GetShaderiv',None,U,U,pi)(q,0x8b81,ct.byref(ok))
 if not ok.value:
  b=ct.create_string_buffer(2048);gl('GetShaderInfoLog',None,U,I,pi,V)(q,2048,None,b);raise RuntimeError(b.value)
 return q
program=gl('CreateProgram',U)()
for shader_id in [shader(0x8b31,vertex),shader(0x8b30,rim)]:gl('AttachShader',None,U,U)(program,shader_id)
gl('LinkProgram',None,U)(program);ok=I();gl('GetProgramiv',None,U,U,pi)(program,0x8b82,ct.byref(ok));assert ok.value
gl('UseProgram',None,U)(program);guni=gl('GetUniformLocation',I,U,S);gattr=gl('GetAttribLocation',I,U,S)
def uni(n): return guni(program,n.encode())
def attr(n): return gattr(program,n.encode())
gl('Uniform1i',None,I,I)(uni('uRimSampler'),0)
mat=(F*16)(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)
gl('UniformMatrix4fv',None,I,I,U,ct.POINTER(F))(uni('uProjectionMatrix'),1,0,mat)
gl('VertexAttrib4f',None,U,F,F,F,F)(attr('inTint'),146/255,223/255,1,1)
gl('VertexAttrib4f',None,U,F,F,F,F)(attr('inTintEffect'),57/255,116/255,185/255,1/255)
gl('Viewport',None,I,I,I,I)(0,0,size,size)
texture=U();gl('GenTextures',None,I,pu)(1,ct.byref(texture));gl('BindTexture',None,U,U)(0xde1,texture)
for mode,p in [(0x2801,0x2601),(0x2800,0x2601),(0x2802,0x812f),(0x2803,0x812f)]:gl('TexParameteri',None,U,U,I)(0xde1,mode,p)
upload=gl('TexImage2D',None,U,I,I,I,I,I,U,U,V)
vptr=gl('VertexAttribPointer',None,U,I,U,U,I,V); enable=gl('EnableVertexAttribArray',None,U);draw=gl('DrawArrays',None,U,I,I)
read=gl('ReadPixels',None,I,I,I,I,U,U,V)
u4=gl('Uniform4f',None,I,F,F,F,F);u2=gl('Uniform2f',None,I,F,F)
gl('ClearColor',None,F,F,F,F)(0,0,0,0)
xy=np.asarray([[-1,-1],[1,-1],[-1,1],[1,1]],dtype=np.float32)
vptr(attr('inPosition'),2,0x1406,0,0,xy.ctypes.data);enable(attr('inPosition'));enable(attr('inTexCoord'))
def sample(im,rect,vf,flip=False):
 # Upload row zero as bottom; UVs are bottom-up. rect has to be the same way.
 im=np.ascontiguousarray(im);h,w,_=im.shape;left,bottom,right,top=rect
 u4(uni('uRimBounds'),left/w,bottom/h,right/w,top/h);u2(uni('uRimInset'),.5/w,.5/h)
 x0,x1,y0,y1=vf; ux=(x1-x0)/size/w;vy=(y1-y0)/size/h
 u4(uni('uRimSteps'),(-1 if flip else 1)*1.5*ux,0,0,-1.5*vy)
 if flip: x0,x1=x1,x0
 uv=np.asarray([(x0/w,y0/h),(x1/w,y0/h),(x0/w,y1/h),(x1/w,y1/h)],np.float32)
 vptr(attr('inTexCoord'),2,0x1406,0,0,uv.ctypes.data)
 upload(0xde1,0,0x1908,w,h,0,0x1908,0x1401,im.ctypes.data);gl('Clear',None,U)(0x4000);draw(5,0,4)
 a=np.zeros((size,size,4),np.uint8);read(0,0,size,size,0x1908,0x1401,a.ctypes.data);assert not GLerror();return a
# Deterministic packed sheet, tight alpha crop, adjacent frame made fully opaque, far outside clear.
canvas=np.zeros((size,2*size,4),np.uint8);canvas[90:171,94:164]=255
control=sample(canvas,(0,0,size,size),(0,size,0,size))
canvas[:,size:]=255
near=sample(canvas,(0,0,size,size),(0,size,0,size));assert np.array_equal(near,control)
assert near[90:171,94:164,3].max()==0
nz=np.argwhere(near[:,:,3]>=8);assert len(nz)>150
extents=[94-int(nz[:,1].min()),int(nz[:,1].max())-163,90-int(nz[:,0].min()),int(nz[:,0].max())-170]
assert all(a in (1,2) for a in extents),extents
left=near[125,93].tolist();right=near[125,164].tolist();assert left[0]>right[0] and left[3]>right[3]
# Integral / peak gives the opacity-equivalent width instead of counting antialiasing as a full pixel.
left_width=float(near[125,:94,3].sum()/near[125,:94,3].max());right_width=float(near[125,164:,3].sum()/near[125,164:,3].max())
assert 1.35<left_width<1.65 and 1.35<right_width<1.65
# Render original packed sword cel; replacing EVERY other texel outside the registered crop with
# hostile opaque white must not alter even one output pixel. Also test both mirror directions.
index=json.loads(Path('assets/sprites_v2/hero_sword/trim-v1/index.json').read_text())
key='actor:hero_sword:idle/0'
page=next(p for p in index['pages'] if key in p['atlas']['frames']); cut=page['atlas']['frames'][key]['frame'];x,y,w,h=[cut[k] for k in ('x','y','w','h')];source=Path(page['image'])
img=np.asarray(Image.open(source).convert('RGBA'))[::-1].copy();H,W=img.shape[:2];bot=H-y-h; rect=(x,bot,x+w,bot+h); window=(x-4,x+w+4,bot-4,bot+h+4)
orig=sample(img,rect,window)
bad=np.full_like(img,255);bad[bot:bot+h,x:x+w]=img[bot:bot+h,x:x+w]
test=sample(bad,rect,window);delta=int(np.count_nonzero(np.any(orig!=test,axis=2))); assert delta==0
reverse=sample(img,rect,window,True);reverse_bad=sample(bad,rect,window,True);flip_delta=int(np.count_nonzero(np.any(reverse!=reverse_bad,axis=2)));assert flip_delta==0
assert np.count_nonzero(orig[:,:,3])>500 and np.count_nonzero(reverse[:,:,3])>500
stats={'context':'isolated EGL pbuffer; no browser, no Phaser scene, no screenshots of gameplay or inference about desktop fps','renderer':renderer,'shader_sha256':hashlib.sha256(rim.encode()).hexdigest(),'shader_linked':True,'egl_version':f'{maj.value}.{mi.value}','synthetic':{'exterior_nontransparent_pixels':int(np.count_nonzero(near[:,:,3])),'width_measured_at_8_of_255_left_right_bottom_top_px':extents,'opacity_equivalent_rim_width_left_right_px':[round(left_width,3),round(right_width,3)],'alpha_at_opaque_interior_max':int(near[90:171,94:164,3].max()),'directional_key_left_vs_fill_right_premultiplied_rgba':[left,right]},'packed_art':{'frame':key,'atlas_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'source_crop':cut,'original_nontransparent_edge_px':int(np.count_nonzero(orig[:,:,3])),'flipped_nontransparent_edge_px':int(np.count_nonzero(reverse[:,:,3])),'pixels_changed_by_filling_other_atlas_cells':delta,'mirrored_pixels_changed_by_filling_other_atlas_cells':flip_delta},'gl_error':0}
if args.report:Path(args.report).write_text(json.dumps(stats,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(stats,ensure_ascii=False))
