from pathlib import Path
import bpy as b
from math import pi,sin,cos,radians as rad
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
root=Path(__file__).resolve().parents[1]
def material(name,color,r):
 m=b.data.materials.new(name);m.use_nodes=True
 s=m.node_tree.nodes['Principled BSDF'].inputs
 s['Metallic'].default_value=.95;s['Base Color'].default_value=(*color,1);s['Roughness'].default_value=r
 return m
gold=material('Antique gold',(.84,.449,.135),.23)
nickel=material('German silver',(.73,.723,.65),.207)
iron=material('Gunmetal',(.105,.106,.094),.31)
def finish(o,m,bevel=0):
 o.data.materials.append(m);o.parent=hub
 if bevel:
  mod=o.modifiers.new('Rounded','BEVEL');mod.width=bevel;mod.segments=3
  o.modifiers.new('Weighted','WEIGHTED_NORMAL')
def disc(y,r,d,m):
 b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=d,rotation=(pi/2,0,0),location=(0,y,0));finish(b.context.object,m,.004)
def wire(pts,width,m,loop=False):
 c=b.data.curves.new('Engraving','CURVE');c.dimensions='3D';c.bevel_depth=width;c.bevel_resolution=1;c.use_fill_caps=True
 sp=c.splines.new('POLY');sp.points.add(len(pts)-1);sp.points.foreach_set('co',[v for p in pts for v in (*p,1)]);sp.use_cyclic_u=loop
 o=b.data.objects.new('Inlay',c);b.context.collection.objects.link(o);finish(o,m)
def surface(name,verts,faces,m,bv=0):
 me=b.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=b.data.objects.new(name,me);b.context.collection.objects.link(o);finish(o,m,bv);return me
for side in [-1,1]:
 hub=b.data.objects.new('Thumb' if side==1 else 'Finger',None);b.context.collection.objects.link(hub)
 hub.rotation_euler.y=rad(11*side)
 # Cross-sections for a tapered convex face and polished edge
 vs=[];fs=[]
 for i,(z,w,th,x) in enumerate([(-.09,.092,.048,0),(.114,.083,.042,.006),(.22,.064,.04,.021),(.7,.048,.031,.024),(1.01,.028,.017,.021),(1.19,.003,.003,.005)]):
  for u,v in [(-1,0),(-.45,1),(.8,1),(1,.84),(1,0)]:
   vs.append(((u*w+x)*side,-v*th*side,z))
  if i:
   for j in range(5):
    k=(i-1)*5;f=[k+j,k+(j+1)%5,k+(j+1)%5+5,k+j+5];fs.append(f)
 fs.extend([[4,3,2,1,0],[25,26,27,28,29]])
 blade=surface('Shear',vs,[f[::-1] for f in fs],nickel,.0025)
 for j in range(5,25,5):blade.polygons[j].material_index=0
 def arc(z):return -side*(.16*(z/.76)**2-.022*z)
 def point(z):return (arc(z),-side*.022,-z)
 wire([point(i*.044) for i in range(18)],.039,gold)
 wire([(arc(z),-side*.059,-z) for z in [i*.04 for i in range(3,18)]],.011,iron)
 for j in range(6):
  z=.22+j*.076
  wire([(arc(z)+.021*cos(t),-side*.058,-z+.037*sin(t)) for t in [i*pi/6 for i in range(12)]],.003,gold,True)
 x=-side*.209;z=-.919
 if side==1:x+=.054;z+=.09
 for r,y,m in [(.037,.017,gold),(.012,.05,nickel),(.01,.051,gold)]:
  a=.17 if m==nickel else .184
  wire([(x+a*cos(i*pi/32),-side*y,z+(a+.027)*sin(i*pi/32)) for i in range(64)],r,m,True)
 if side==1:
  wire([(x-.18*i/16,-.015*side,z-.21-.155*sin(i*pi/32)) for i in range(17)],.022,gold)
  b.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.033,location=(x-.18,-.015*side,z-.365));finish(b.context.object,gold)
 disc(-.034*side,.098,.069,iron);disc(-.068*side,.085,.02,gold);disc(-.08*side,.062,.013,nickel);disc(-.09*side,.037,.011,iron)
 for j in range(12):
  t=j*pi/6
  wire([(.04*sin(t),-.09*side,.04*cos(t)),(.058*sin(t),-.09*side,.058*cos(t))],.003,gold)
b.ops.object.select_all(action='DESELECT')
for o in list(b.context.scene.objects):
 if o.type=='CURVE':o.select_set(True);b.context.view_layer.objects.active=o
b.ops.object.convert(target='MESH')
b.ops.export_scene.gltf(filepath=str(root/'public/media/shears.glb'),export_format='GLB',export_apply=True)
s=b.context.scene;s.render.engine='CYCLES';s.cycles.samples=14;s.render.film_transparent=True
s.render.resolution_x=s.render.resolution_y=1040;s.render.resolution_percentage=100
s.world=b.data.worlds.new('Night');s.world.color=(.09,.08,.06)
for p,a,c,w,h in [((1,-3,2),280,(1,.76,.51),1,4),((-2,-2,0),220,(1,.9,.8),1,5),((0,-3,-2),260,(.91,.95,1),3,.5),((.1,-3,.4),78,(1,.83,.57),.24,3),((1,2,1),290,(1,.55,.3),3,1)]:
 b.ops.object.light_add(type='AREA',location=p);l=b.context.object;l.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
 l.data.energy=a;l.data.color=c;l.data.shape='RECTANGLE';l.data.size=w;l.data.size_y=h
b.ops.object.camera_add(location=(.39,-4,.2));cam=b.context.object;cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=51;s.camera=cam
s.render.filepath=str(root/'work/shears.png')
b.ops.wm.save_as_mainfile(filepath=str(root/'work/Shears.blend'))
b.ops.render.render(write_still=True)
