import json
import re
import shutil
import time
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
ASSETS_ROOT = PROJECT_ROOT / 'buyudaren/assets'
RESOURCES_ROOT = ASSETS_ROOT / 'resources'
REPORT_ROOT = PROJECT_ROOT / 'results/asset_cleanup'
IMAGE_EXTS = {'.png', '.jpg', '.jpeg', '.webp'}
TEXT_EXTS = {'.ts', '.json', '.scene', '.prefab', '.fire', '.meta'}


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding='utf-8'))


def add_resource_path(used: set[str], value: str) -> None:
    if not value or value.startswith('audio/'):
        return
    normalized = value.replace('\\', '/').strip().lstrip('/')
    if normalized.startswith('resources/'):
        normalized = normalized[len('resources/'):]
    if normalized.lower().endswith(tuple(IMAGE_EXTS)):
        normalized = str(Path(normalized).with_suffix('')).replace('\\', '/')
    if normalized.startswith(('sprites/', 'ui/')):
        used.add(normalized)


def walk_strings(value: Any):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for item in value:
            yield from walk_strings(item)
    elif isinstance(value, dict):
        for item in value.values():
            yield from walk_strings(item)


def add_sequence(used: set[str], folder: str, prefix: str, count: int) -> None:
    folder = folder.replace('\\', '/').strip().strip('/')
    for index in range(1, count + 1):
        used.add(f'{folder}/{prefix}{index:02d}')


def collect_config_references() -> set[str]:
    used: set[str] = set()
    config_root = RESOURCES_ROOT / 'config'

    for path in config_root.glob('*.json'):
        data = load_json(path)
        for text in walk_strings(data):
            add_resource_path(used, text)

    fish_path = config_root / 'fish.json'
    if fish_path.exists():
        for fish in load_json(fish_path):
            visual = fish.get('visual', {})
            add_resource_path(used, visual.get('icon', ''))
            add_resource_path(used, visual.get('shadow', ''))
            for clip_name in ('swim', 'hit', 'die'):
                clip = visual.get(clip_name, {})
                if all(key in clip for key in ('folder', 'framePrefix', 'frameCount')):
                    add_sequence(used, clip['folder'], clip['framePrefix'], int(clip['frameCount']))

    effects_path = config_root / 'effects.json'
    if effects_path.exists():
        for effect in load_json(effects_path):
            add_resource_path(used, effect.get('sprite', ''))
            if all(key in effect for key in ('folder', 'framePrefix', 'frameCount')):
                add_sequence(used, effect['folder'], effect['framePrefix'], int(effect['frameCount']))

    return used


def collect_text_bundle() -> str:
    chunks = []
    image_meta_suffixes = tuple(f'{ext}.meta' for ext in IMAGE_EXTS)
    for path in ASSETS_ROOT.rglob('*'):
        if path.suffix.lower() not in TEXT_EXTS:
            continue
        if path.name.lower().endswith(image_meta_suffixes):
            continue
        try:
            chunks.append(path.read_text(encoding='utf-8', errors='ignore'))
        except Exception:
            continue
    return '\n'.join(chunks)


def image_stem(path: Path) -> str:
    return path.relative_to(RESOURCES_ROOT).with_suffix('').as_posix()


def meta_uuid_for(image: Path) -> str | None:
    meta = image.with_suffix(image.suffix + '.meta')
    if not meta.exists():
        return None
    try:
        return json.loads(meta.read_text(encoding='utf-8')).get('uuid')
    except Exception:
        return None


def move_file(source: Path, target_root: Path) -> str:
    rel = source.relative_to(RESOURCES_ROOT)
    target = target_root / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(source), str(target))
    return rel.as_posix()


def main() -> None:
    run_id = time.strftime('%Y%m%d_%H%M%S')
    unused_root = REPORT_ROOT / f'unused_assets_{run_id}'
    report_dir = REPORT_ROOT / f'run_{run_id}'
    report_dir.mkdir(parents=True, exist_ok=True)

    explicit_used = collect_config_references()
    text_bundle = collect_text_bundle()
    images = [path for path in RESOURCES_ROOT.rglob('*') if path.suffix.lower() in IMAGE_EXTS]

    unused = []
    used = []
    for image in images:
        stem = image_stem(image)
        uuid = meta_uuid_for(image)
        stem_referenced = stem in explicit_used or stem in text_bundle or image.name in text_bundle
        uuid_referenced = bool(uuid and len(re.findall(re.escape(uuid), text_bundle)) > 1)
        if stem_referenced or uuid_referenced:
            used.append(stem)
        else:
            unused.append(image)

    moved = []
    moved_meta = []
    for image in unused:
        if image.exists():
            moved.append(move_file(image, unused_root))
        meta = image.with_suffix(image.suffix + '.meta')
        if meta.exists():
            moved_meta.append(move_file(meta, unused_root))

    report = {
        'resources_root': str(RESOURCES_ROOT),
        'unused_root': str(unused_root),
        'report_dir': str(report_dir),
        'total_images': len(images),
        'used_count': len(used),
        'unused_moved_count': len(moved),
        'unused_meta_moved_count': len(moved_meta),
        'explicit_used_count': len(explicit_used),
        'moved': moved,
        'moved_meta': moved_meta,
    }
    (report_dir / 'unused_assets_report.json').write_text(
        json.dumps(report, indent=2, ensure_ascii=False),
        encoding='utf-8',
    )
    print(json.dumps({
        'total_images': report['total_images'],
        'used_count': report['used_count'],
        'unused_moved_count': report['unused_moved_count'],
        'unused_meta_moved_count': report['unused_meta_moved_count'],
        'unused_root': report['unused_root'],
        'report': str(report_dir / 'unused_assets_report.json'),
    }, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
