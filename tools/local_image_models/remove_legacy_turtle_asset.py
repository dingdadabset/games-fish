import json
import shutil
from pathlib import Path

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
RESOURCES_ROOT = PROJECT_ROOT / 'buyudaren/assets/resources'
REMOVED_ID = 'turtle'


def write_json(path: Path, data) -> None:
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def remove_file(path: Path) -> None:
    if path.exists():
        path.unlink()


def main() -> None:
    fish_path = RESOURCES_ROOT / 'config/fish.json'
    scene_path = RESOURCES_ROOT / 'config/scene_themes.json'
    wave_path = RESOURCES_ROOT / 'config/spawn_waves.json'
    ui_path = RESOURCES_ROOT / 'config/ui.json'
    economy_path = RESOURCES_ROOT / 'config/economy.json'

    fish_config = json.loads(fish_path.read_text(encoding='utf-8'))
    scene_config = json.loads(scene_path.read_text(encoding='utf-8'))
    waves = json.loads(wave_path.read_text(encoding='utf-8'))
    ui_config = json.loads(ui_path.read_text(encoding='utf-8'))
    economy_config = json.loads(economy_path.read_text(encoding='utf-8'))

    fish_config = [item for item in fish_config if item.get('id') != REMOVED_ID]
    for scene in scene_config:
        if isinstance(scene.get('exclusiveFishIds'), list):
            scene['exclusiveFishIds'] = [fish_id for fish_id in scene['exclusiveFishIds'] if fish_id != REMOVED_ID]
    for wave in waves:
        if isinstance(wave.get('fishIds'), list):
            wave['fishIds'] = [fish_id for fish_id in wave['fishIds'] if fish_id != REMOVED_ID]
    ui_config.get('fishIcons', {}).pop(REMOVED_ID, None)
    if isinstance(economy_config.get('fish'), list):
        economy_config['fish'] = [item for item in economy_config['fish'] if item.get('fishId') != REMOVED_ID]

    write_json(fish_path, fish_config)
    write_json(scene_path, scene_config)
    write_json(wave_path, waves)
    write_json(ui_path, ui_config)
    write_json(economy_path, economy_config)

    resource_dir = RESOURCES_ROOT / 'sprites/fish/ai/turtle'
    if resource_dir.exists():
        shutil.rmtree(resource_dir)
    remove_file(RESOURCES_ROOT / 'sprites/fish/ai/turtle.meta')
    remove_file(RESOURCES_ROOT / 'ui/icon/fish/ai/fish_turtle_icon.png')
    remove_file(RESOURCES_ROOT / 'ui/icon/fish/ai/fish_turtle_icon.png.meta')

    print(json.dumps({'removed': REMOVED_ID, 'deletedResourceDir': str(resource_dir)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
