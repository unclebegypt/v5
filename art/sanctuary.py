import bpy as b, math, json,time,os
from math import sin,cos,pi
from mathutils import Vector
from pathlib import Path
import random,sys
random.seed(27)
work=Path(__file__).resolve().parents[1]/'work'
work.mkdir(exist_ok=True)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
mode=args[0] if args else 'draft'

b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=9
s.cycles.max_bounces=4
s.cycles.use_denoising=True
s.render.resolution_x=960
s.render.resolution_y=540
s.render.resolution_percentage=100
s.world=b.data.worlds.new('Midnight')
s.world.color=(.019,.022,.027)
s.view_settings.look='AgX - Medium High Contrast'
def mat(name,color,metal,rough,scale,strength,dist,leather=False):
 m=b.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes;L=m.node_tree.links.new
 bs=n['Principled BSDF'];bs.inputs['Metallic'].default_value=metal
 def wire(a,i,c,j):L(a.outputs[i],c.inputs[j])
 coord=n.new('ShaderNodeTexCoord')
 def noise(freq):
  v=n.new('ShaderNodeTexNoise');v.inputs['Scale'].default_value=freq; v.inputs['Detail'].default_value=4
  wire(coord,'Object',v,'Vector')
  return v
 a=noise(7)
 if name in ['Walnut','Rosewood']:
  v=n.new('ShaderNodeVectorMath');v.operation='MULTIPLY';v.inputs[1].default_value=(.34,13,6)
  wire(coord,'Object',v,0);wire(v,0,a,'Vector')
 r=n.new('ShaderNodeValToRGB')
 for el,v,fac in zip(r.color_ramp.elements,[.25,.75],[.3,1.1]):
  el.position=v;el.color=[i*fac for i in color]+[1]
 wire(a,'Fac',r,'Fac');wire(r,'Color',bs,'Base Color')
 k=n.new('ShaderNodeMapRange');k.inputs[1].default_value=.25;k.inputs[2].default_value=.75;k.inputs[3].default_value=rough+.17;k.inputs[4].default_value=rough-.095
 wire(noise(15),'Fac',k,0);wire(k,0,bs,'Roughness')
 bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=strength;bump.inputs['Distance'].default_value=dist
 wire(noise(scale),'Fac',bump,'Height');wire(bump,'Normal',bs,'Normal')
 if leather:
  vor=n.new('ShaderNodeTexVoronoi');vor.feature='DISTANCE_TO_EDGE';vor.inputs['Scale'].default_value=235;wire(coord,'Object',vor,'Vector')
  q=n.new('ShaderNodeMath');q.operation='MINIMUM';q.inputs[1].default_value=.105;wire(vor,0,q,0)
  bump2=n.new('ShaderNodeBump');bump2.inputs['Strength'].default_value=.58;bump2.inputs['Distance'].default_value=.004;wire(q,0,bump2,'Height');wire(bump,'Normal',bump2,'Normal');wire(bump2,'Normal',bs,'Normal')
 return m
gold=mat('Worn brass',(.74,.393,.144),.94,.283,170,.27,.0014)
glint=mat('Gilt',(.96,.641,.288),.9,.239,160,.14,.0008)
black=mat('Cast iron',(.049,.042,.031),.74,.46,96,.49,.005)
red=mat('Oxblood',(.27,.012,.005),.42,.255,80,.15,.001)
bg=mat('Hide',(.023,.015,.012),.07,.52,96,.6,.009,True)
def obj(m,bev=0):
 o=b.context.object;o.data.materials.append(m)
 if bev:
  mod=o.modifiers.new('Soft edge','BEVEL');mod.width=bev;mod.segments=4
  o.modifiers.new('Normals','WEIGHTED_NORMAL')
 return o

from mathutils import Euler
from math import radians as R
p0=None
def root(p,angle=0):
 global p0
 p0=b.data.objects.new('Assembly',None);b.context.collection.objects.link(p0);p0.location=p;p0.rotation_euler.z=R(angle)
 return p0
def part(m,bev=0):
 o=obj(m,bev);o.parent=p0;return o
def box(p,d,m,bv=.003,a=0):
 b.ops.mesh.primitive_cube_add(size=1,location=p)
 o=b.context.object;o.dimensions=d;b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.rotation_euler=(R(a),0,0) if type(a)!=tuple else tuple(map(R,a))
 o=part(m,bv)
 if bv: o.modifiers[0].segments=6
 return o
def cyl(p,r,h,m,bv=.002,a=0,n=48):
 b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=p,rotation=(R(a),0,0))
 return part(m,bv)
def rod(p,q,r,m,bv=.001,n=24):
 u,v=Vector(p),Vector(q)
 o=cyl((u+v)/2,r,(u-v).length,m,bv,n=n)
 o.rotation_euler=(v-u).to_track_quat('Z','Y').to_euler();return o
def ball(p,r,m):
 b.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=r,location=p)
 o=part(m)
 for f in o.data.polygons:f.use_smooth=True
 return o
def line(ps,w,m,close=False):
 cr=b.data.curves.new('Piping','CURVE');cr.dimensions='3D';cr.bevel_depth=w;cr.bevel_resolution=3;cr.use_fill_caps=True
 sp=cr.splines.new('POLY');sp.points.add(len(ps)-1);sp.points.foreach_set('co',[v for p in ps for v in (*p,1)]);sp.use_cyclic_u=close
 o=b.data.objects.new('Trim',cr);b.context.collection.objects.link(o);o.parent=p0;o.data.materials.append(m)
def trim(p,w,h,r,m,t=.003,rot=0):
 ps=[]
 for j,(x,y) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
  for i in range(10):
   a=(j+i/9)*pi/2
   ps.append(Vector(p)+Euler((R(rot),0,0)).to_matrix()@Vector((x*(w/2-r)+cos(a)*r,y*(h/2-r)+sin(a)*r,0)))
 line(ps,t,m,True)
def emit(c,e):
 m=b.data.materials.new('Tungsten');m.use_nodes=True;n=m.node_tree.nodes
 e1=n.new('ShaderNodeEmission');e1.inputs[0].default_value=(*c,1);e1.inputs[1].default_value=e
 m.node_tree.links.new(e1.outputs[0],n['Material Output'].inputs[0]);return m
def aim(o,pt):o.rotation_euler=(Vector(pt)-o.location).to_track_quat('-Z','Y').to_euler()
def light(p,pt,en,w,h,c=(1,.68,.38)):
 b.ops.object.light_add(type='AREA',location=p);o=b.context.object;aim(o,pt);d=o.data;d.energy=en;d.color=c;d.shape='RECTANGLE';d.size=w;d.size_y=h;return o
leather=mat('Napa',(.013,.012,.01),.11,.37,244,.38,.001,True)
piping=mat('Cord',(.073,.033,.017),.15,.32,110,.23,.001)
enamel=mat('Lacquer',(.012,.013,.014),.5,.215,88,.09,.0003)
wood=mat('Walnut',(.137,.042,.017),.06,.375,48,.26,.002)
rose=mat('Rosewood',(.058,.022,.011),.07,.35,38,.25,.0013)
stone=mat('Slate',(.034,.029,.026),.04,.49,22,.39,.006)
brass=mat('Antique brass',(.69,.413,.212),.94,.235,161,.15,.0005)
silver=mat('Chrome',(.67,.65,.6),.96,.18,244,.12,.0003)
mirror=mat('Mirror',(.145,.135,.121),1,.065,14,.004,.0001)
bulb=emit((1,.42,.101),28)
white=emit((1,.6,.345),1.45)
def chair():
 # pedestal turned in concentric castings
 for z,h,r,m in [(0,.029,.405,black),(.028,.019,.403,brass),(.046,.028,.389,enamel),(.072,.009,.361,gold),(.078,.032,.313,enamel),(.11,.016,.245,brass),(.125,.028,.208,enamel),(.15,.157,.159,enamel),(.16,.019,.164,gold),(.279,.027,.17,brass),(.312,.202,.101,silver),(.40,.052,.133,brass),(.449,.085,.226,enamel),(.458,.012,.23,brass)]:
  cyl((0,0,z+h/2),r,h,m,min(.009,h*.32),n=96)
 box((0,0,.542),(.734,.666,.094),enamel,.04)
 box((0,0,.584),(.739,.679,.037),brass,.017)
 box((0,-.01,.665),(.722,.657,.155),leather,.072)
 trim((0,-.01,.672),.729,.659,.068,piping,.004)
 for i in range(-4,5):box((i*.068,-.017,.735),(.068,.588,.06),leather,.028)
 # reclining back
 def back(x,y,z,w,d,h,m,r):
  return box((x,.279+y+.21*z,.77+z),(w,d,h),m,r,-12)
 back(0,.044,.29,.722,.129,.71,enamel,.064)
 back(0,.028,.299,.729,.102,.703,brass,.05)
 back(0,-.021,.29,.713,.139,.682,leather,.067)
 back(0,-.058,.3,.673,.134,.631,leather,.063)
 trim((0,.23,.77+.29),.649,.61,.062,piping,.004,78)
 for i in range(-4,5):
  back(.066*i,-.124+.002*i*i,.298,.068,.078,.534,leather,.033)
 for t in [-1,1]:
  back(t*.302,-.093,.292,.107,.134,.632,leather,.052)
  back(t*.324,-.033,.31,.025,.057,.505,piping,.012)
  for j in range(15):ball((t*.355,.251+j*.008,.818+.038*j),.0065,brass)
 back(0,.006,.711,.083,.034,.242,silver,.008)
 back(0,.014,.798,.41,.079,.176,brass,.038)
 back(0,-.054,.805,.435,.157,.205,leather,.072)
 trim((0,.324,1.576),.437,.185,.06,piping,.004,78)
 # armrests and foot assembly
 for t in [-1,1]:
  x=t*.385
  rod((.327*t,.244,.721),(.422*t,.244,.721),.091,brass)
  rod((.422*t,.244,.721),(.435*t,.244,.721),.068,enamel)
  rod((.435*t,.244,.721),(.44*t,.244,.721),.035,gold)
  rod((x,.241,.72),(x,.327,1.21),.032,brass)
  rod((x,.241,.72),(x,.195,.958),.029,brass)
  rod((x,-.174,.565),(x,-.243,.929),.033,brass)
  for z in [.606,.645,.836,.882]:cyl((x,-.174-(z-.565)*.19,z),.039,.021,enamel,.004,11)
  box((x,-.022,.915),(.142,.655,.06),brass,.026)
  box((x,-.022,.956),(.154,.662,.093),leather,.044)
  trim((x,-.022,.957),.156,.663,.047,piping,.003)
  box((t*.33,-.289,.517),(.071,.114,.13),brass,.017)
  rod((t*.316,-.304,.517),(t*.316,-.643,.214),.032,brass)
  rod((t*.316,-.643,.214),(t*.316,-.879,.267),.028,brass)
  ball((t*.316,-.645,.217),.038,glint)
 box((0,-.461,.397),(.608,.364,.081),brass,.027,42)
 box((0,-.492,.432),(.579,.35,.113),leather,.047,42)
 trim((0,-.535,.479),.517,.281,.036,piping,.003,42)
 for i in range(-4,5):box((i*.055,-.532,.478),(.055,.245,.03),leather,.014,42)
 box((0,-.775,.225),(.649,.277,.044),brass,.021,-12)
 box((0,-.775,.251),(.602,.246,.026),black,.012,-12)
 for i in range(12):rod((-.292,-.88+.019*i,.289-.004*i),(.292,-.88+.019*i,.289-.004*i),.005,brass)
 rod((.419,.233,.701),(.48,.351,.429),.012,brass);ball((.48,.351,.429),.034,wood)
root((.38,0,0),-31)
chair();p0=None

# paneled walnut interior
for i in range(28):box((0,-4+i*.26,-.05),(11,.258,.098),rose,.003)
box((0,2.13,1.76),(11,.22,4),rose)
box((0,-4.8,1.8),(12,.15,4),rose)
for i in range(-3,4):
 x=i*1.73-.09
 box((x,1.86,.452),(1.726,.64,.894),rose,.02)
 box((x,1.82,.903),(1.735,.78,.073),stone,.014)
 box((x,1.437,.865),(1.728,.015,.014),gold)
 for j in [-1,0,1]:
  for k in range(3):
   v=x+j*.562;z=.24+.23*k
   box((v,1.523,z),(.548,.062,.22),wood,.013)
   box((v,1.482,z),(.504,.034,.159),rose,.014)
   cyl((v,1.451,z),.031,.044,brass,.009,90)
 # arched mirror, dark glass and stepped trim
 box((x,1.965,1.593),(1.208,.05,1.332),mirror,.001)
 cyl((x,1.969,2.258),.604,.05,mirror,.001,90,96)
 for r,y,m,t in [(.674,1.935,wood,.065),(.643,1.91,brass,.017),(.61,1.91,enamel,.03),(.596,1.9,gold,.005)]:
  line([(x+r,y,.942)]+[(x+r*cos(j*pi/64),y,2.258+r*sin(j*pi/64)) for j in range(65)]+[(x-r,y,.942)],t,m)
 v=x+.865
 for w,d,m in [(.24,.14,wood),(.172,.164,rose),(.083,.208,wood)]:box((v,2,1.945),(w,d,2.12),m,.014)
 # backbar grooming bottles
 for j in range(8):
  u=x+random.choice([-1,1])*random.uniform(.36,.78)
  y=random.uniform(1.49,1.821);h=random.uniform(.1,.244);r=random.uniform(.025,.059)
  cyl((u,y,.94+h/2),r,h,random.choice([red,black,enamel,wood]),r*.36)
  cyl((u,y,.94+h),r*.48,.064,brass,.004)
  cyl((u,y,.95+h*.45),r+.0004,h*.33,random.choice([black,rose,gold]),.001)
def lamp(x,y,z):
 # caged brass light
 cyl((x,y,z+.89),.006,1.464,black)
 for dz,r,h,m in [(.195,.03,.067,black),(.159,.054,.03,gold),(.129,.092,.049,brass),(.104,.103,.008,black),(-.136,.093,.016,gold),(-.15,.07,.015,brass),(-.181,.023,.042,black),(0,.037,.192,bulb)]:
  cyl((x,y,z+dz),r,h,m,.006)
 for j in range(6):
  a=j*pi/3
  cyl((x+cos(a)*.082,y+sin(a)*.082,z),.004,.261,brass)
 b.ops.object.light_add(type='POINT',location=(x,y-.106,z))
 d=b.context.object.data;d.energy=5;d.color=(1,.32,.081);d.shadow_soft_size=.116
for x in [-2.68,-.955,.775,2.505]:lamp(x,1.445,1.884)
for i in [-1,1]:
 box((i*3.64,0,2),(.2,10,4.3),rose)
 for j in range(35):box((i*3.52,-3.6+j*.17,1.7),(.033,.07,3.4),wood)
for j in range(-2,3):
 x=j*1.752
 box((x,-4.683,2),(1.2,.02,2.81),white)
 for k in range(22):box((x,-4.63,.605+k*.13),(1.288,.11,.117),rose,.003,22)
 box((x,-4.562,2),(.052,.056,3),rose)
box((0,0,3.52),(10,12,.103),wood)
# accent lighting
light((2.65,.77,2.84),(.41,0,.96),384,1.31,.32,(1,.72,.46))
light((1.47,1.39,1.4),(.3,0,.92),80,.176,1.36,(1,.43,.146))
light((-2.3,-1.012,2.32),(.4,0,1),43,.88,1.8,(.79,.88,1))
light((-1.12,.68,2.5),(.42,0,1),94,.39,1.8,(1,.73,.434))
light((.15,-2.7,2.59),(.4,0,1),13,1.51,.26,(1,.78,.56))
light((1.9,1.21,2.8),(.4,2,1.53),20,1.42,1.32)
# cinematic cameras
b.ops.object.camera_add(location=(0,-4.08,1.075))
cam=b.context.object;s.camera=cam;cam.data.lens=42
aim(cam,(-.36,.08,.846))
cam.data.dof.use_dof=True;cam.data.dof.focus_distance=4.128;cam.data.dof.aperture_fstop=.83
s.view_settings.exposure=-.58
s.render.image_settings.file_format='PNG'
if mode=='wide':
 s.render.resolution_x=2220;s.render.resolution_y=1420;s.cycles.samples=22
if mode.startswith('tall'):
 cam.location=(.73,-3.75,1.16);aim(cam,(.38,0,1.18));cam.data.lens=46;cam.data.dof.focus_distance=3.79
 s.render.resolution_x=570;s.render.resolution_y=960
 if mode=='tall':s.render.resolution_x=1120;s.render.resolution_y=1980;s.cycles.samples=21
s.render.filepath=str(work/(mode+'.png'))
if mode=='wide':b.ops.wm.save_as_mainfile(filepath=str(work/'Sanctuary.blend'),compress=True)
b.ops.render.render(write_still=True)
