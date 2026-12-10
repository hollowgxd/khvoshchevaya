import json
from pathlib import Path
import unreal as u
tasks=json.loads((Path(__file__).resolve().parents[1]/'Staged/imports.json').read_text())
tools=u.AssetToolsHelpers.get_asset_tools()
for src in tasks:
    folder, name = src['destination'].rsplit('/',1)
    task=u.AssetImportTask()
    for key,value in dict(filename=src['source'],destination_path=folder+'/'+name,automated=True,save=True,replace_existing=False).items():
        task.set_editor_property(key,value)
    tools.import_asset_tasks([task])
    if not task.get_editor_property('imported_object_paths'):
        raise RuntimeError('Import produced no assets: '+src['source'])
