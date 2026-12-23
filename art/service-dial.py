"""Build the layered, solid-backed menu medallion. No moving parts in this asset."""
from math import sin, cos, tau
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def finish(name, value, metallic):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF").inputs
    shader['Base Color'].default_value = (value, value, value, 1)
    shader['Metallic'].default_value = metallic
    shader['Roughness'].default_value = 0.57
    return material

steel = finish('Oxidised steel', 0.16, 0.45)
shadow = finish('Recess', 0.027, 0.25)
silver = finish('Worn edge', 0.35, 0.55)
plate = finish('Print', 1, 0)

def lathe(name, profile, materials, indices, cx=0, cy=0, segments=96):
    verts, faces = [], []
    for radius, z in profile:
        for i in range(segments):
            angle = tau*i/segments
            verts.append((cx+radius*cos(angle), cy+radius*sin(angle),z))
    for j in range(len(profile)-1):
        for i in range(segments):
            a=j*segments+i
            b=j*segments+(i+1)%segments
            faces.append((a,b,b+segments,a+segments))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    for mat in materials:
        mesh.materials.append(mat)
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    uv=mesh.uv_layers.new()
    for face in mesh.polygons:
        face.material_index=indices[face.index//segments]
        for li in face.loop_indices:
            v=mesh.vertices[mesh.loops[li].vertex_index].co
            uv.data[li].uv=((1+v.x)/2,(1+v.y)/2)
    return obj

lathe('Service menu',[(0,-.42),(.96,-.42),(.99,-.4),(1,-.384),(1,-.335),(.98,-.317),(.98,-.23),(.995,-.22),(.995,-.185),(.975,-.174),(.975,-.055),(1,-.035),(1,-.01),(.99,0),(0,0)],
    [shadow,steel,silver,plate],[0,1,2,1,0,1,2,1,0,1,2,1,2,3],segments=96)
for i in range(6):
    a=i*tau/6
    lathe('Index '+str(i+1),[(.269,0),(.256,.032),(.242,.032),(.225,0)],
        [shadow,steel,silver],[1,2,0],.662*sin(a),.662*cos(a),40)
    # The silver stamp follows the same planar UVs as the artwork beneath it.
    lathe('Relief '+str(i+1),[(.201,0),(.201,.028),(.19,.043),(.181,.044),(.175,.039),(.087,.045),(.076,.049),(.068,.058),(0,.065)],
        [plate,steel,silver],[1,2,0,1,0,1,2,0],.662*sin(a),.662*cos(a),36)
lathe('Makers mark',[(.32,0),(.31,.025),(.297,.025),(.278,0)],[steel,silver],[0,1,0])
# Batch all relief into four material groups for low-power WebGL.
bpy.ops.object.select_all(action="SELECT")
bpy.context.view_layer.objects.active = scene.objects["Service menu"]
bpy.ops.object.join()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'work/service-dial.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public/media/service-dial.glb'),export_format='GLB',export_yup=False,export_animations=False)
