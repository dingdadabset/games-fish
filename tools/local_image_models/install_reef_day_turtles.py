import json
import math
import uuid
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
RESOURCES_ROOT = PROJECT_ROOT / 'buyudaren/assets/resources'
SOURCE_ROOT = PROJECT_ROOT / 'results/generated_assets/fish_swim/turtle_species_40_candidates_v1/selected_turtle_species_review'
PREVIEW_PATH = PROJECT_ROOT / 'results/generated_assets/fish_swim/turtle_species_40_candidates_v1/reef_day_turtles_installed_preview.jpg'

TURTLES = {
    'green_sea_turtle': {
        'source': SOURCE_ROOT / 'turtle_01_green_sea_turtle.png',
        'icon': SOURCE_ROOT / 'turtle_01_green_sea_turtle_icon.png',
        'name': '绿海龟', 'tier': 5, 'rarity': 'rare', 'sizeBand': 'mid', 'color': '#39b66a',
        'radius': 36, 'speed': 32, 'hp': 6, 'score': 38, 'coinReward': 18,
        'amplitude': 12, 'frequency': 0.5, 'spawnWeight': 7, 'minPhase': 1, 'maxPhase': 3,
        'catchBase': 0.33, 'specialReward': 30,
        'archive': ('绿海龟会在珊瑚浅滩和海草区巡游，是第一张地图中最贴合浅海生态的宝藏龟。', '珊瑚浅滩海草带', '速度较慢但轮廓清晰，适合中倍率稳定追击。'),
    },
    'hawksbill_turtle': {
        'source': SOURCE_ROOT / 'turtle_02_hawksbill_turtle.png',
        'icon': SOURCE_ROOT / 'turtle_02_hawksbill_turtle_icon.png',
        'name': '玳瑁海龟', 'tier': 6, 'rarity': 'rare', 'sizeBand': 'mid', 'color': '#b87935',
        'radius': 35, 'speed': 34, 'hp': 7, 'score': 52, 'coinReward': 22,
        'amplitude': 11, 'frequency': 0.52, 'spawnWeight': 5, 'minPhase': 1, 'maxPhase': 3,
        'catchBase': 0.305, 'specialReward': 36,
        'archive': ('玳瑁海龟常出没于珊瑚礁环境，琥珀色甲片让浅海地图的稀有目标更醒目。', '珊瑚礁边缘', '比普通海龟更稀有，出现时建议优先锁定。'),
    },
    'loggerhead_turtle': {
        'source': SOURCE_ROOT / 'turtle_03_loggerhead_turtle.png',
        'icon': SOURCE_ROOT / 'turtle_03_loggerhead_turtle_icon.png',
        'name': '赤蠵龟', 'tier': 7, 'rarity': 'rare', 'sizeBand': 'big', 'color': '#9d5a32',
        'radius': 42, 'speed': 30, 'hp': 8, 'score': 68, 'coinReward': 30,
        'amplitude': 10, 'frequency': 0.46, 'spawnWeight': 3, 'minPhase': 2, 'maxPhase': 3,
        'catchBase': 0.275, 'specialReward': 48,
        'archive': ('赤蠵龟体型厚重，适合作为珊瑚浅滩后半段的小型高价值目标。', '外礁缓流区', '耐打且收益更高，适合炮台升级后拦截。'),
    },
}

CANVAS_BY_SIZE = {'mid': (576, 352), 'big': (640, 384)}


def write_dir_meta(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)
    meta_path = Path(str(path) + '.meta')
    if meta_path.exists():
        return
    meta = {
        'ver': '1.2.0',
        'importer': 'directory',
        'imported': True,
        'uuid': str(uuid.uuid4()),
        'files': [],
        'subMetas': {},
        'userData': {},
    }
    meta_path.write_text(json.dumps(meta, indent=2), encoding='utf-8')


def write_image_meta(path: Path) -> None:
    image_uuid = str(uuid.uuid4())
    texture_id = '6c48a'
    meta = {
        'ver': '1.0.27',
        'importer': 'image',
        'imported': True,
        'uuid': image_uuid,
        'files': ['.json', '.png'],
        'subMetas': {
            texture_id: {
                'importer': 'texture',
                'uuid': f'{image_uuid}@{texture_id}',
                'displayName': path.stem,
                'id': texture_id,
                'name': 'texture',
                'userData': {
                    'wrapModeS': 'clamp-to-edge',
                    'wrapModeT': 'clamp-to-edge',
                    'minfilter': 'linear',
                    'magfilter': 'linear',
                    'mipfilter': 'none',
                    'anisotropy': 0,
                    'isUuid': True,
                    'imageUuidOrDatabaseUri': image_uuid,
                    'visible': False,
                },
                'ver': '1.0.22',
                'imported': True,
                'files': ['.json'],
                'subMetas': {},
            }
        },
        'userData': {
            'type': 'texture',
            'fixAlphaTransparencyArtifacts': False,
            'hasAlpha': True,
            'redirect': f'{image_uuid}@{texture_id}',
        },
    }
    path.with_suffix(path.suffix + '.meta').write_text(json.dumps(meta, indent=2), encoding='utf-8')


def crop_subject(image: Image.Image) -> Image.Image:
    image = image.convert('RGBA')
    alpha = image.getchannel('A')
    bbox = alpha.point(lambda value: 255 if value > 18 else 0).getbbox()
    subject = image.crop(bbox) if bbox else image
    alpha = subject.getchannel('A')
    rgb = Image.new('RGB', subject.size, (0, 0, 0))
    rgb.paste(subject.convert('RGB'), mask=alpha)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.08)
    rgb = ImageEnhance.Color(rgb).enhance(1.05)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.2)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=0.8, percent=80, threshold=3))
    result = rgb.convert('RGBA')
    result.putalpha(alpha)
    return result


def fit_on_canvas(subject: Image.Image, size: tuple[int, int], scale: float = 0.9, offset: tuple[int, int] = (0, 0), angle: float = 0) -> Image.Image:
    canvas = Image.new('RGBA', size, (0, 0, 0, 0))
    frame = subject.convert('RGBA')
    if angle:
        frame = frame.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
    frame.thumbnail((int(size[0] * scale), int(size[1] * scale)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(frame, ((size[0] - frame.width) // 2 + offset[0], (size[1] - frame.height) // 2 + offset[1]))
    return canvas


def swim_frame(subject: Image.Image, size: tuple[int, int], index: int, count: int) -> Image.Image:
    phase = index / count * math.tau
    stretch = subject.resize(
        (max(1, int(subject.width * (1 + math.sin(phase) * 0.018))), max(1, int(subject.height * (1 - math.sin(phase) * 0.012)))),
        Image.Resampling.BICUBIC,
    )
    return fit_on_canvas(
        stretch,
        size,
        0.9,
        (int(math.cos(phase) * size[0] * 0.008), int(math.sin(phase * 1.15) * size[1] * 0.012)),
        math.sin(phase) * 0.9,
    )


def hit_frame(subject: Image.Image, size: tuple[int, int], index: int) -> Image.Image:
    frame = fit_on_canvas(subject, size, 0.9, ((index - 1) * 5, 0), (-0.7, 0.8, -0.3)[index])
    overlay = Image.new('RGBA', size, (255, 255, 255, (100, 58, 30)[index]))
    return Image.alpha_composite(frame, overlay)


def die_frame(subject: Image.Image, size: tuple[int, int], index: int, count: int) -> Image.Image:
    frame = fit_on_canvas(subject, size, 0.9 - index * 0.035, (index * 7, index * 4), 5 + index * 8)
    *rgb, alpha = frame.split()
    frame.putalpha(alpha.point(lambda value: int(value * (1 - index / count * 0.7))))
    return frame


def save_png(path: Path, image: Image.Image) -> None:
    write_dir_meta(path.parent)
    image.save(path, optimize=True)
    write_image_meta(path)


def build_entry(fish_id: str, data: dict) -> dict:
    story, habitat, note = data['archive']
    return {
        'id': fish_id,
        'name': data['name'],
        'family': 'turtle',
        'tier': data['tier'],
        'rarity': data['rarity'],
        'sizeBand': data['sizeBand'],
        'color': data['color'],
        'radius': data['radius'],
        'speed': data['speed'],
        'hp': data['hp'],
        'score': data['score'],
        'coinReward': data['coinReward'],
        'amplitude': data['amplitude'],
        'frequency': data['frequency'],
        'spawnWeight': data['spawnWeight'],
        'minPhase': data['minPhase'],
        'maxPhase': data['maxPhase'],
        'catchBase': data['catchBase'],
        'special': 'treasure',
        'specialReward': data['specialReward'],
        'visual': {
            'size': data['sizeBand'],
            'icon': f'ui/icon/fish/ai/fish_{fish_id}_icon',
            'shadow': 'sprites/common/shadow_fish_mid',
            'shadowScale': 1.05 if data['sizeBand'] == 'big' else 1.0,
            'swim': {'folder': f'sprites/fish/ai/{fish_id}/swim', 'framePrefix': f'fish_{fish_id}_swim_', 'frameCount': 6, 'fps': 6, 'loop': True},
            'hit': {'folder': f'sprites/fish/ai/{fish_id}/hit', 'framePrefix': f'fish_{fish_id}_hit_', 'frameCount': 3, 'fps': 12, 'loop': False},
            'die': {'folder': f'sprites/fish/ai/{fish_id}/die', 'framePrefix': f'fish_{fish_id}_die_', 'frameCount': 5, 'fps': 12, 'loop': False},
            'hitEffectId': 'fx_hit_spark_blue',
            'catchEffectId': 'fx_coin_burst_mid',
            'deathEffectId': 'fx_bubble_pop_small',
            'facing': 'right',
        },
        'behaviorTags': ['guard'],
        'collectionSetIds': ['reef_beginner'],
        'archive': {'story': story, 'habitat': habitat, 'collectorNote': note},
    }


def make_preview(items: list[tuple[str, Path]], output: Path) -> None:
    thumb_w, thumb_h, label_h = 220, 140, 30
    sheet = Image.new('RGB', (thumb_w * len(items), thumb_h + label_h), (18, 58, 72))
    draw = ImageDraw.Draw(sheet)
    for index, (fish_id, path) in enumerate(items):
        image = Image.open(path).convert('RGBA')
        bg = Image.new('RGBA', image.size, (32, 98, 112, 255))
        bg.alpha_composite(image)
        bg.thumbnail((thumb_w - 12, thumb_h - 12), Image.Resampling.LANCZOS)
        x0 = index * thumb_w
        sheet.paste(bg.convert('RGB'), (x0 + (thumb_w - bg.width) // 2, 6 + (thumb_h - bg.height) // 2))
        draw.text((x0 + 8, thumb_h + 4), fish_id, fill=(238, 250, 255))
    output.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(output, quality=92)


def main() -> None:
    fish_path = RESOURCES_ROOT / 'config/fish.json'
    scene_path = RESOURCES_ROOT / 'config/scene_themes.json'
    ui_path = RESOURCES_ROOT / 'config/ui.json'
    fish_config = json.loads(fish_path.read_text(encoding='utf-8'))
    scene_config = json.loads(scene_path.read_text(encoding='utf-8'))
    ui_config = json.loads(ui_path.read_text(encoding='utf-8'))
    by_id = {item['id']: item for item in fish_config}
    preview_items = []

    for fish_id, data in TURTLES.items():
        write_dir_meta(RESOURCES_ROOT / f'sprites/fish/ai/{fish_id}')
        subject = crop_subject(Image.open(data['source']))
        size = CANVAS_BY_SIZE[data['sizeBand']]
        for clip_name, count in [('swim', 6), ('hit', 3), ('die', 5)]:
            for index in range(count):
                if clip_name == 'swim':
                    image = swim_frame(subject, size, index, count)
                elif clip_name == 'hit':
                    image = hit_frame(subject, size, index)
                else:
                    image = die_frame(subject, size, index, count)
                path = RESOURCES_ROOT / f'sprites/fish/ai/{fish_id}/{clip_name}/fish_{fish_id}_{clip_name}_{index + 1:02d}.png'
                save_png(path, image)
                if clip_name == 'swim' and index == 0:
                    preview_items.append((fish_id, path))
        icon_path = RESOURCES_ROOT / f'ui/icon/fish/ai/fish_{fish_id}_icon.png'
        icon = Image.open(data['icon']).convert('RGBA') if data['icon'].exists() else fit_on_canvas(subject, (128, 128), 0.86)
        save_png(icon_path, icon)
        ui_config.setdefault('fishIcons', {})[fish_id] = f'ui/icon/fish/ai/fish_{fish_id}_icon'
        entry = build_entry(fish_id, data)
        if fish_id in by_id:
            by_id[fish_id].clear()
            by_id[fish_id].update(entry)
        else:
            fish_config.append(entry)

    reef = scene_config[0]
    ids = reef.setdefault('exclusiveFishIds', [])
    insert_after = ids.index('turtle') + 1 if 'turtle' in ids else len(ids)
    for fish_id in reversed(list(TURTLES.keys())):
        if fish_id in ids:
            ids.remove(fish_id)
        ids.insert(insert_after, fish_id)
    reef['specialOutput'] = '小丑鱼、霓虹灯鱼、黄尾雀鲷等浅海小鱼高频成群，鹦嘴鱼/刺尾鱼提供中等奖励，绿海龟、玳瑁海龟、赤蠵龟与珊瑚石斑王提供惊喜奖励'

    fish_config.sort(key=lambda item: (item.get('minPhase', 1), item.get('tier', 1), item['id']))
    fish_path.write_text(json.dumps(fish_config, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    scene_path.write_text(json.dumps(scene_config, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    ui_path.write_text(json.dumps(ui_config, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    make_preview(preview_items, PREVIEW_PATH)
    print(json.dumps({'installed': list(TURTLES.keys()), 'scene': reef['id'], 'preview': str(PREVIEW_PATH), 'fish_count': len(fish_config)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
