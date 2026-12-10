"""Run via UnrealEditor -ExecutePythonScript=.../office_map.py."""
import json
from pathlib import Path
import unreal as u
layout = json.loads(Path(__file__).with_name('layout.json').read_text())
levels = u.get_editor_subsystem(u.LevelEditorSubsystem)
actors = u.get_editor_subsystem(u.EditorActorSubsystem)
if not levels.new_level('/Game/Maps/Office'):
    raise RuntimeError('Cannot create Office; refusing to overwrite an existing map')
spawn = actors.spawn_actor_from_class
cube = u.load_asset('/Engine/BasicShapes/Cube')
for x,y,z,w,d,h in layout['boxes']:
    actor = spawn(u.StaticMeshActor,u.Vector(x,y,z))
    actor.static_mesh_component.set_static_mesh(cube)
    actor.set_actor_scale3d(u.Vector(w/100,d/100,h/100))
for offset in (0,100,-100,200):
    x,y,z = layout['start']
    spawn(u.PlayerStart,u.Vector(x+offset,y,z))
for floor in range(4):
    for x in (1000,3000,5000):
        for y in (850,2400,3950):
            light = spawn(u.PointLight,u.Vector(x,y,floor*500+380))
            comp = light.get_component_by_class(u.PointLightComponent)
            comp.set_mobility(u.ComponentMobility.MOVABLE)
            comp.set_intensity(12000)
            comp.set_attenuation_radius(2200)
if not levels.save_current_level():
    raise RuntimeError('Map save failed')
