"""Reproducible V5.1 stadium architecture pass on the supplied V4 .blend.

Run with Blender 4.5+:
  blender -b outputs/iacovone-v4-urban.blend -P outputs/v5-1-source/build_stadium_v5_1.py
  blender -b outputs/iacovone-v4-urban.blend -P outputs/v5-1-source/build_stadium_v5_1.py -- --pilot

All dimensions are visual estimates in metres. Urban objects, stands, seats and
the branding collection are deliberately untouched.
"""
import bpy
import math
import os
import sys
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PILOT = '--pilot' in sys.argv
OUT = os.path.join(ROOT, 'v5-1-materials')
os.makedirs(OUT, exist_ok=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 20 if PILOT else 24
scene.render.resolution_x = 1100
scene.render.resolution_y = 680
scene.render.resolution_percentage = 100
sun_day = bpy.data.objects.get('LGT_day_sun')
if sun_day:
    # Daylight from the forecourt side exposes the facade's actual material.
    sun_day.rotation_euler = Vector((-1,-1,-1)).to_track_quat('-Z','Y').to_euler()

def collection(name):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        bpy.data.collections['IACOVONE'].children.link(c)
    return c

facade_col, roof_col, structure_col = (collection(n) for n in ('Facade', 'Roof', 'Structure'))
base_col = collection('V51_BASE')

def delete_object(obj):
    bpy.data.objects.remove(obj, do_unlink=True)

for name in ('FACADE_continuous_metal', 'ROOF_perimeter_skin', 'TRUSS_static_batch'):
    obj = bpy.data.objects.get(name)
    if obj: delete_object(obj)
for obj in list(structure_col.objects):
    if obj.name.startswith(('STRUCT_brace_', 'STRUCT_column_')):
        delete_object(obj)

def image(name, pixels, noncolor=False):
    im = bpy.data.images.get(name) or bpy.data.images.new(name, width=256, height=256, alpha=True)
    im.pixels[:] = pixels
    if noncolor: im.colorspace_settings.name = 'Non-Color'
    im.filepath_raw = os.path.join(OUT, name + '.png')
    im.file_format = 'PNG'
    im.save()
    im.pack()
    return im

def fract(v): return v - math.floor(v)

colors, orm, normals = [], [], []
for y in range(256):
    for x in range(256):
        u, v = x / 256, y / 256
        noise = fract(math.sin(x * 127.1 + y * 311.7) * 43758.5453) - .5
        streak = math.sin(u * math.tau * 20 + .22 * math.sin(v * math.tau * 3))
        seam = -.065 if x in (0, 1, 254, 255) else 0
        shade = noise * .024 + streak * .018 + seam
        colors.extend((.70 + shade, .72 + shade, .73 + shade, 1))
        rough = max(.38, min(.68, .52 + noise * .10 + streak * .025))
        orm.extend((.93, rough, .38, 1))
        normals.extend((.5 + streak * .014, .5 + noise * .010, .998, 1))

base_image = image('V51_galvanized_base', colors)
orm_image = image('V51_galvanized_orm', orm, True)
normal_image = image('V51_galvanized_normal', normals, True)

def metal(name, tint, metallic=.62, roughness=.52, texture=True):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*tint, 1)
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    bs = nodes.new('ShaderNodeBsdfPrincipled')
    bs.inputs['Base Color'].default_value = (*tint, 1)
    bs.inputs['Metallic'].default_value = metallic
    bs.inputs['Roughness'].default_value = roughness
    links.new(bs.outputs['BSDF'], out.inputs['Surface'])
    if texture:
        tex = nodes.new('ShaderNodeTexImage'); tex.image = base_image
        links.new(tex.outputs['Color'], bs.inputs['Base Color'])
        packed = nodes.new('ShaderNodeTexImage'); packed.image = orm_image
        sep = nodes.new('ShaderNodeSeparateColor')
        links.new(packed.outputs['Color'], sep.inputs['Color'])
        links.new(sep.outputs['Green'], bs.inputs['Roughness'])
        links.new(sep.outputs['Blue'], bs.inputs['Metallic'])
        normal_tex = nodes.new('ShaderNodeTexImage'); normal_tex.image = normal_image
        nm = nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = .18
        links.new(normal_tex.outputs['Color'], nm.inputs['Color'])
        links.new(nm.outputs['Normal'], bs.inputs['Normal'])
    m['v51_source'] = 'Original procedural texture, estimated finish; not a measured sample'
    return m

panel = metal('V51_Galvanized_panel', (.60, .625, .64))
panel_shadow = metal('V51_Galvanized_shadow', (.48, .51, .53), .57, .57, False)
roof_metal = metal('V51_Roof_metal', (.67, .70, .72), .50, .58)
seam_metal = metal('V51_Roof_seam', (.26, .29, .31), .54, .58, False)
steel = metal('V51_Truss_steel', (.36, .40, .43), .62, .55, False)
concrete = metal('V51_Structural_concrete', (.39, .40, .38), 0, .88, False)
recess = metal('V51_Recess', (.09, .12, .13), .10, .80, False)

# Existing V4 edge profiles remain. Their shading is corrected without changing
# the aperture or spectator geometry.
for name in ('M_RoofPaleSilver', 'M_RoofPaleSilver.004'):
    m = bpy.data.materials.get(name)
    if m and m.use_nodes:
        bs = m.node_tree.nodes.get('Principled BSDF')
        if bs:
            bs.inputs['Metallic'].default_value = .48
            bs.inputs['Roughness'].default_value = .58
for name in ('M_SatinSilver', 'M_SatinSilver.004'):
    m = bpy.data.materials.get(name)
    if m and m.use_nodes:
        bs = m.node_tree.nodes.get('Principled BSDF')
        if bs:
            bs.inputs['Metallic'].default_value = .58
            bs.inputs['Roughness'].default_value = .55

def resampled(length, width, radius, count=192):
    """Corresponding corner and straight samples across every profile."""
    corners = ((length/2-radius, width/2-radius, 0),
               (-length/2+radius, width/2-radius, 90),
               (-length/2+radius, -width/2+radius, 180),
               (length/2-radius, -width/2+radius, 270))
    result=[]
    for k,(cx,cy,start) in enumerate(corners):
        for j in range(16):
            a=math.radians(start+j*90/16)
            result.append(Vector((cx+radius*math.cos(a),cy+radius*math.sin(a))))
        end=Vector((cx+radius*math.cos(math.radians(start+90)),
                    cy+radius*math.sin(math.radians(start+90))))
        nx,ny,na=corners[(k+1)%4]
        begin=Vector((nx+radius*math.cos(math.radians(na)),
                      ny+radius*math.sin(math.radians(na))))
        for j in range(32): result.append(end.lerp(begin,j/32))
    assert len(result)==count
    return result

N = 192
facade_profiles = [
    (12.35, resampled(185.6, 141.6, 22.0)),
    (16.15, resampled(191.4, 147.4, 23.2)),
    (20.75, resampled(193.5, 149.5, 24.0)),
    (24.85, resampled(190.0, 146.0, 23.0)),
]
roof_outer = resampled(190.0, 146.0, 23.0)
roof_inner = resampled(151.0, 110.0, 14.0)
base_outline = resampled(185.0, 141.0, 22.0)

class MeshBuilder:
    def __init__(self): self.verts=[]; self.faces=[]; self.uv=[]; self.mids=[]
    def quad(self, points, uv=((0,0),(1,0),(1,1),(0,1)), mid=0):
        k = len(self.verts)
        self.verts.extend(points)
        self.faces.append((k,k+1,k+2,k+3))
        self.uv.append(uv)
        self.mids.append(mid)
    def prism(self, corners, depth, mid=0, vertical=False):
        self.quad(corners, mid=mid)
        back=[Vector(p)- (Vector((0,0,depth)) if vertical else
              Vector((p.x,p.y,0)).normalized()*depth) for p in corners]
        self.quad(tuple(reversed(back)), mid=mid)
        for k in range(4): self.quad((corners[k],back[k],back[(k+1)%4],corners[(k+1)%4]), mid=mid)
    def beam(self, a, b, radius, sides=6):
        a,b=Vector(a),Vector(b)
        axis=(b-a).normalized()
        tangent=axis.cross(Vector((0,0,1)))
        if tangent.length < .01: tangent=axis.cross(Vector((0,1,0)))
        tangent.normalize(); bitangent=axis.cross(tangent).normalized()
        start=len(self.verts)
        for center in (a,b):
            for j in range(sides):
                t=math.tau*j/sides
                self.verts.append(center+radius*(math.cos(t)*tangent+math.sin(t)*bitangent))
        for j in range(sides):
            self.faces.append((start+j,start+(j+1)%sides,start+sides+(j+1)%sides,start+sides+j))
            self.uv.append(((0,0),(1,0),(1,1),(0,1))); self.mids.append(0)
    def finish(self, name, col, materials):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts,[],self.faces); mesh.update()
        ob=bpy.data.objects.new(name,mesh); col.objects.link(ob)
        for m in materials: mesh.materials.append(m)
        uv=mesh.uv_layers.new(name='V51_Panel_UV')
        for polygon, coords, mid in zip(mesh.polygons,self.uv,self.mids):
            polygon.material_index=mid
            for li,coord in zip(polygon.loop_indices,coords): uv.data[li].uv=coord
        return ob

def lerp_point(a,b,f,z): return Vector((a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,z))

facade_mesh=MeshBuilder()
roof_mesh=MeshBuilder()
seam_mesh=MeshBuilder()
truss_mesh=MeshBuilder()
base_mesh=MeshBuilder()
recess_mesh=MeshBuilder()

indices = range(N)
for i in indices:
    next_i=(i+1)%N
    # A true module gap gives the skin scale and contact shadow absent in V4.
    for row in range(len(facade_profiles)-1):
        z0,p0=facade_profiles[row]; z1,p1=facade_profiles[row+1]
        a,b=p0[i],p0[next_i]; c,d=p1[i],p1[next_i]
        s,t=.015,.985
        low0=lerp_point(a,b,s,z0+.055); low1=lerp_point(a,b,t,z0+.055)
        high0=lerp_point(c,d,s,z1-.055); high1=lerp_point(c,d,t,z1-.055)
        # Facet the upper band by a few centimetres; the main silhouette stays fixed.
        offset=.08*math.sin(math.tau*i/N*5+row*.7)
        drift=Vector((low0.x,low0.y,0)).normalized()*offset
        facade_mesh.prism((low0+drift,low1+drift,high1+drift,high0+drift),.14,0)
    # Pitched roof panels with shallow but real seams and metal edge thickness.
    for radial in range(5):
        t0=(radial+.012)/5; t1=(radial+.988)/5
        def roof_point(index, along, radial_t):
            a=roof_outer[index]; b=roof_outer[(index+1)%N]
            c=roof_inner[index]; d=roof_inner[(index+1)%N]
            outside=a.lerp(b,along); inside=c.lerp(d,along)
            z=25.02+(30.82-25.02)*radial_t
            q=outside.lerp(inside,radial_t)
            return Vector((q.x,q.y,z))
        a=roof_point(i,.014,t0); b=roof_point(i,.986,t0)
        c=roof_point(i,.986,t1); d=roof_point(i,.014,t1)
        roof_mesh.prism((a,b,c,d),.16,0,vertical=True)
        if i%4==0:
            seam_mesh.beam(roof_point(i,.008,t0)+Vector((0,0,.06)),roof_point(i,.008,t1)+Vector((0,0,.06)),.045)

# Replace the V4 truss batch, whose local bounds ran far beyond the roof.
for i in range(0,N,3):
        j=(i+3)%N
        a=roof_outer[i]; b=roof_inner[i]
        c=roof_outer[j]; d=roof_inner[j]
        anchor_a=Vector((a.x*.96,a.y*.96,23.4))
        anchor_c=Vector((c.x*.96,c.y*.96,23.4))
        low_a=Vector((b.x*1.025,b.y*1.025,27.7))
        low_c=Vector((d.x*1.025,d.y*1.025,27.7))
        top_a=Vector((b.x*1.025,b.y*1.025,30.25))
        top_c=Vector((d.x*1.025,d.y*1.025,30.25))
        for start,end,radius in ((anchor_a,top_a,.11),(anchor_c,top_c,.11),
                                 (anchor_a,low_a,.085),(anchor_c,low_c,.085),
                                 (low_a,top_a,.075),(low_c,top_c,.075),
                                 (top_a,top_c,.09),(low_a,low_c,.09),
                                 (top_a,low_c,.065)):
            truss_mesh.beam(start,end,radius)
# Open bays, concrete bearings and recessed doors provide real shadows.
for i in range(0,N,3):
        p=base_outline[i]; q=base_outline[(i+3)%N]
        x,y=p.x,p.y
        base_mesh.beam((x,y,.30),(x,y,9.0),.32,8)
        base_mesh.beam((x,y,8.35),(q.x,q.y,8.35),.24,6)
        # Recessed elements are explicitly representative; access counts are unverified.
        if i%12 in (0,3):
            mid=p.lerp(q,.5)*.94
            recess_mesh.beam((mid.x,mid.y,.35),(mid.x,mid.y,5.6),.54,8)

facade_mesh.finish('FACADE_V51_panels',facade_col,[panel,panel_shadow])
roof_mesh.finish('ROOF_V51_panels',roof_col,[roof_metal])
seam_mesh.finish('ROOF_V51_ribs',roof_col,[seam_metal])
truss_mesh.finish('TRUSS_V51_spatial',structure_col,[steel])
base_mesh.finish('BASE_V51_frame',base_col,[concrete])
recess_mesh.finish('BASE_V51_recesses',base_col,[recess])

def aim_camera(name, location, target, lens=52):
    camera=bpy.data.objects.get(name)
    if camera is None:
        data=bpy.data.cameras.new(name)
        camera=bpy.data.objects.new(name,data)
        collection('Cameras').objects.link(camera)
    camera.location=location
    camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.lens=lens
    return camera

if PILOT:
    scene.camera=aim_camera('CAM_V51_pilot',(172,135,63),(71,59,23),50)
    scene.render.filepath=os.path.join(ROOT,'v5-1-pilot.png')
    bpy.ops.render.render(write_still=True)
else:
    cameras=[
        ('aerial',(230,-260,160),(0,0,14),43),
        ('facade',(163,-190,39),(62,-61,16),55),
        ('roof',(120,-105,100),(0,0,25),48),
        ('base',(124,-141,15),(60,-66,5),58),
        ('truss',(0,-8,12),(0,-58,28),50),
    ]
    for label,position,target,lens in cameras:
        scene.camera=aim_camera('CAM_V51_'+label,position,target,lens)
        scene.render.filepath=os.path.join(ROOT,'v5-1-'+label+'.png')
        bpy.ops.render.render(write_still=True)
    # Separate night evidence without changing the saved daytime lighting.
    day_world=scene.world.node_tree.nodes['Background'].inputs['Strength']
    original_world=day_world.default_value
    day_world.default_value=.10
    sun=bpy.data.objects.get('LGT_day_sun')
    original_sun=sun.data.energy if sun else None
    if sun: sun.data.energy=.12
    scene.camera=aim_camera('CAM_V51_night',(175,-320,75),(0,0,17),51)
    scene.render.filepath=os.path.join(ROOT,'v5-1-night.png')
    bpy.ops.render.render(write_still=True)
    day_world.default_value=original_world
    if sun: sun.data.energy=original_sun
    scene.camera=bpy.data.objects['CAM_V51_aerial']
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'iacovone-v5-1.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'iacovone-v5-1.glb'),export_format='GLB',
                              export_cameras=False,export_lights=False)
    print('V51_RESULT',len(bpy.data.objects),len(bpy.data.collections['BUILDINGS_FAR'].objects),
          len(bpy.data.collections['BUILDINGS_MEDIUM'].objects),len(bpy.data.collections['BUILDINGS_NEAR'].objects))
