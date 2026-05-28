import json
import math
import uuid
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
RESOURCES_ROOT = PROJECT_ROOT / 'buyudaren/assets/resources'
MANIFEST_PATH = PROJECT_ROOT / 'results/generated_assets/fish_swim/new_species_10_candidates_v1/new_fish_10_candidates_manifest.json'
PREVIEW_PATH = PROJECT_ROOT / 'results/generated_assets/fish_swim/new_species_10_candidates_v1/installed_new_fish_10_preview.jpg'

SELECTED = {
    'lanternfish': '003',
    'manta_ray': '008',
    'angelfish': '010',
    'seahorse': '015',
    'moray_eel': '020',
    'whale_shark': '022',
    'swordfish': '028',
    'jellyfish': '030',
    'jade_carp': '036',
    'red_snapper': '039',
}

FISH_ENTRIES = {
    'lanternfish': {
        'name': '深海灯笼鱼', 'family': 'lantern', 'tier': 4, 'rarity': 'uncommon', 'sizeBand': 'mid', 'color': '#2ae8ff',
        'radius': 30, 'speed': 36, 'hp': 4, 'score': 28, 'coinReward': 11, 'amplitude': 10, 'frequency': 0.56,
        'spawnWeight': 12, 'minPhase': 1, 'maxPhase': 2, 'catchBase': 0.36,
    },
    'manta_ray': {
        'name': '蓝翼魔鬼鱼', 'family': 'ray', 'tier': 6, 'rarity': 'rare', 'sizeBand': 'big', 'color': '#39c8ff',
        'radius': 42, 'speed': 32, 'hp': 7, 'score': 48, 'coinReward': 18, 'amplitude': 12, 'frequency': 0.5,
        'spawnWeight': 10, 'minPhase': 2, 'maxPhase': 3, 'catchBase': 0.31,
    },
    'angelfish': {
        'name': '黄金神仙鱼', 'family': 'tropical', 'tier': 3, 'rarity': 'uncommon', 'sizeBand': 'small', 'color': '#ffd84a',
        'radius': 26, 'speed': 42, 'hp': 3, 'score': 20, 'coinReward': 9, 'amplitude': 12, 'frequency': 0.68,
        'spawnWeight': 16, 'minPhase': 1, 'maxPhase': 2, 'catchBase': 0.38,
    },
    'seahorse': {
        'name': '碧蓝海马', 'family': 'mythic', 'tier': 4, 'rarity': 'rare', 'sizeBand': 'small', 'color': '#35e4f2',
        'radius': 24, 'speed': 30, 'hp': 4, 'score': 30, 'coinReward': 12, 'amplitude': 9, 'frequency': 0.52,
        'spawnWeight': 9, 'minPhase': 1, 'maxPhase': 2, 'catchBase': 0.35,
    },
    'moray_eel': {
        'name': '翠影海鳗', 'family': 'deepsea', 'tier': 7, 'rarity': 'rare', 'sizeBand': 'big', 'color': '#55d24f',
        'radius': 38, 'speed': 36, 'hp': 8, 'score': 62, 'coinReward': 22, 'amplitude': 16, 'frequency': 0.44,
        'spawnWeight': 9, 'minPhase': 2, 'maxPhase': 3, 'catchBase': 0.29,
    },
    'whale_shark': {
        'name': '星斑鲸鲨', 'family': 'shark', 'tier': 14, 'rarity': 'legend', 'sizeBand': 'boss', 'color': '#4ba3ff',
        'radius': 82, 'speed': 26, 'hp': 18, 'score': 360, 'coinReward': 110, 'amplitude': 9, 'frequency': 0.4,
        'spawnWeight': 4, 'minPhase': 3, 'maxPhase': 3, 'catchBase': 0.11,
    },
    'swordfish': {
        'name': '银刃旗鱼', 'family': 'deepsea', 'tier': 6, 'rarity': 'rare', 'sizeBand': 'mid', 'color': '#78d8ff',
        'radius': 34, 'speed': 42, 'hp': 6, 'score': 45, 'coinReward': 16, 'amplitude': 10, 'frequency': 0.62,
        'spawnWeight': 12, 'minPhase': 2, 'maxPhase': 3, 'catchBase': 0.32,
    },
    'jellyfish': {
        'name': '水晶水母', 'family': 'deepsea', 'tier': 5, 'rarity': 'rare', 'sizeBand': 'mid', 'color': '#b15dff',
        'radius': 36, 'speed': 28, 'hp': 5, 'score': 40, 'coinReward': 15, 'amplitude': 13, 'frequency': 0.46,
        'spawnWeight': 10, 'minPhase': 2, 'maxPhase': 3, 'catchBase': 0.33,
    },
    'jade_carp': {
        'name': '翡翠锦鲤', 'family': 'mythic', 'tier': 10, 'rarity': 'elite', 'sizeBand': 'huge', 'color': '#54e28c',
        'radius': 52, 'speed': 34, 'hp': 11, 'score': 130, 'coinReward': 42, 'amplitude': 13, 'frequency': 0.5,
        'spawnWeight': 7, 'minPhase': 2, 'maxPhase': 3, 'catchBase': 0.22, 'special': 'treasure', 'specialReward': 45,
    },
    'red_snapper': {
        'name': '赤焰鲷鱼', 'family': 'tropical', 'tier': 4, 'rarity': 'uncommon', 'sizeBand': 'mid', 'color': '#f04448',
        'radius': 30, 'speed': 40, 'hp': 4, 'score': 26, 'coinReward': 11, 'amplitude': 11, 'frequency': 0.64,
        'spawnWeight': 14, 'minPhase': 1, 'maxPhase': 2, 'catchBase': 0.36,
    },
}

CANVAS_BY_SIZE = {
    'small': (512, 320),
    'mid': (576, 352),
    'big': (640, 384),
    'huge': (704, 416),
    'boss': (768, 432),
}


def write_image_meta(path: Path) -> None:
    image_uuid = str(uuid.uuid4())
    texture_id = '6c48a'
    display_name = path.stem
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
                'displayName': display_name,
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


def connected_cutout(image: Image.Image) -> Image.Image:
    image = image.convert('RGBA')
    width, height = image.size
    pixels = image.load()
    samples = []
    step = max(1, min(width, height) // 64)
    for x in range(0, width, step):
        for y in (0, height - 1):
            samples.append(pixels[x, y][:3])
    for y in range(0, height, step):
        for x in (0, width - 1):
            samples.append(pixels[x, y][:3])
    corner_samples = [pixels[x, y][:3] for x, y in [(0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1), (width // 2, 0), (width // 2, height - 1)]]
    bg = tuple(sorted(channel)[len(channel) // 2] for channel in zip(*samples))
    bg_palette = corner_samples + [bg]
    alpha = Image.new('L', image.size, 255)
    alpha_pixels = alpha.load()
    visited = bytearray(width * height)
    queue = []

    def min_bg_dist(r: int, g: int, b: int) -> float:
        return min(math.sqrt((r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2) for c in bg_palette)

    def likely_flat_backdrop(r: int, g: int, b: int) -> bool:
        high_light = r > 185 and g > 185 and b > 185 and max(r, g, b) - min(r, g, b) < 58
        cyan_card = g > 135 and b > 145 and r < 165 and abs(g - b) < 85
        dark_card = b > 95 and g > 60 and r < 95 and max(r, g, b) - min(r, g, b) < 95
        return high_light or cyan_card or dark_card

    def close_to_bg(x: int, y: int) -> bool:
        r, g, b, a = pixels[x, y]
        return a <= 8 or min_bg_dist(r, g, b) < 64 or likely_flat_backdrop(r, g, b)

    def add(x: int, y: int) -> None:
        idx = y * width + x
        if visited[idx] or not close_to_bg(x, y):
            return
        visited[idx] = 1
        queue.append((x, y))

    for x in range(width):
        add(x, 0)
        add(x, height - 1)
    for y in range(height):
        add(0, y)
        add(width - 1, y)

    while queue:
        x, y = queue.pop()
        alpha_pixels[x, y] = 0
        if x > 0:
            add(x - 1, y)
        if x + 1 < width:
            add(x + 1, y)
        if y > 0:
            add(x, y - 1)
        if y + 1 < height:
            add(x, y + 1)

    for y in range(height):
        for x in range(width):
            r, g, b, a = pixels[x, y]
            dist = min_bg_dist(r, g, b)
            if likely_flat_backdrop(r, g, b) or dist < 48:
                alpha_pixels[x, y] = 0
            elif dist < 82:
                alpha_pixels[x, y] = min(alpha_pixels[x, y], int((dist - 48) * 7.5))

    alpha = alpha.filter(ImageFilter.GaussianBlur(0.45))
    image.putalpha(alpha)
    mask = alpha.point(lambda value: 255 if value > 18 else 0)
    bbox = mask.getbbox()
    return image.crop(bbox) if bbox else image


def enhance_subject(subject: Image.Image) -> Image.Image:
    alpha = subject.getchannel('A')
    rgb = Image.new('RGB', subject.size, (0, 0, 0))
    rgb.paste(subject.convert('RGB'), mask=alpha)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.16)
    rgb = ImageEnhance.Color(rgb).enhance(1.12)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.32)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.1, percent=120, threshold=3))
    result = rgb.convert('RGBA')
    result.putalpha(alpha)
    return result


def fit_on_canvas(subject: Image.Image, size: tuple[int, int], scale: float = 0.9, offset=(0, 0), angle=0) -> Image.Image:
    canvas = Image.new('RGBA', size, (0, 0, 0, 0))
    frame = subject.convert('RGBA')
    if angle:
        frame = frame.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
    frame.thumbnail((int(size[0] * scale), int(size[1] * scale)), Image.Resampling.LANCZOS)
    x = (size[0] - frame.width) // 2 + offset[0]
    y = (size[1] - frame.height) // 2 + offset[1]
    canvas.alpha_composite(frame, (x, y))
    return canvas


def swim_frame(subject: Image.Image, size: tuple[int, int], index: int, count: int) -> Image.Image:
    phase = index / count * math.tau
    frame = subject.resize((max(1, int(subject.width * (1 + math.sin(phase) * 0.025))), max(1, int(subject.height * (1 - math.sin(phase) * 0.016)))), Image.Resampling.BICUBIC)
    return fit_on_canvas(frame, size, scale=0.9, offset=(int(math.cos(phase) * size[0] * 0.01), int(math.sin(phase * 1.2) * size[1] * 0.016)), angle=math.sin(phase) * 1.2)


def hit_frame(subject: Image.Image, size: tuple[int, int], index: int) -> Image.Image:
    frame = fit_on_canvas(subject, size, scale=0.9, offset=(index * 5 - 5, 0), angle=(-0.8, 0.9, -0.4)[index])
    overlay = Image.new('RGBA', size, (255, 255, 255, (105, 65, 35)[index]))
    return Image.alpha_composite(frame, overlay)


def die_frame(subject: Image.Image, size: tuple[int, int], index: int, count: int) -> Image.Image:
    frame = fit_on_canvas(subject, size, scale=0.9 - index * 0.035, offset=(index * 8, index * 5), angle=6 + index * 9)
    r, g, b, a = frame.split()
    frame.putalpha(a.point(lambda value: int(value * (1 - index / count * 0.72))))
    return frame


def save_png(path: Path, image: Image.Image) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True)
    write_image_meta(path)


def make_preview(items: list[tuple[str, Path]], output: Path) -> None:
    thumb_w, thumb_h, label_h = 210, 140, 30
    columns = 5
    rows = math.ceil(len(items) / columns)
    sheet = Image.new('RGB', (columns * thumb_w, rows * (thumb_h + label_h)), (18, 58, 72))
    draw = ImageDraw.Draw(sheet)
    for index, (fish_id, path) in enumerate(items):
        image = Image.open(path).convert('RGBA')
        bg = Image.new('RGBA', image.size, (32, 98, 112, 255))
        bg.alpha_composite(image)
        bg.thumbnail((thumb_w - 12, thumb_h - 12), Image.Resampling.LANCZOS)
        x0 = index % columns * thumb_w
        y0 = index // columns * (thumb_h + label_h)
        sheet.paste(bg.convert('RGB'), (x0 + (thumb_w - bg.width) // 2, y0 + 6 + (thumb_h - bg.height) // 2))
        draw.text((x0 + 8, y0 + thumb_h + 4), fish_id, fill=(238, 250, 255))
    output.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(output, quality=92)


def build_entry(fish_id: str) -> dict:
    base = dict(FISH_ENTRIES[fish_id])
    entry = {'id': fish_id, **base}
    entry['visual'] = {
        'size': base['sizeBand'],
        'icon': f'ui/icon/fish/ai/fish_{fish_id}_icon',
        'shadow': 'sprites/common/shadow_fish_mid',
        'shadowScale': 1.08 if base['sizeBand'] in {'huge', 'boss'} else 1.0,
        'swim': {'folder': f'sprites/fish/ai/{fish_id}/swim', 'framePrefix': f'fish_{fish_id}_swim_', 'frameCount': 6, 'fps': 6, 'loop': True},
        'hit': {'folder': f'sprites/fish/ai/{fish_id}/hit', 'framePrefix': f'fish_{fish_id}_hit_', 'frameCount': 3, 'fps': 12, 'loop': False},
        'die': {'folder': f'sprites/fish/ai/{fish_id}/die', 'framePrefix': f'fish_{fish_id}_die_', 'frameCount': 5, 'fps': 12, 'loop': False},
        'hitEffectId': 'fx_hit_spark_blue',
        'catchEffectId': 'fx_coin_burst_big' if base['sizeBand'] in {'huge', 'boss'} else ('fx_coin_burst_mid' if base['sizeBand'] in {'big', 'mid'} else 'fx_coin_burst_small'),
        'deathEffectId': 'fx_bubble_pop_small',
        'facing': 'right',
    }
    return entry


def main() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding='utf-8'))
    by_choice = {item['choice_id']: item for item in manifest}
    config_path = RESOURCES_ROOT / 'config/fish.json'
    wave_path = RESOURCES_ROOT / 'config/spawn_waves.json'
    ui_path = RESOURCES_ROOT / 'config/ui.json'
    fish_config = json.loads(config_path.read_text(encoding='utf-8'))
    waves = json.loads(wave_path.read_text(encoding='utf-8'))
    ui_config = json.loads(ui_path.read_text(encoding='utf-8'))
    by_id = {item['id']: item for item in fish_config}
    preview_items = []

    for fish_id, choice_id in SELECTED.items():
        source = Path(by_choice[choice_id]['image'])
        subject = enhance_subject(connected_cutout(Image.open(source)))
        size = CANVAS_BY_SIZE[FISH_ENTRIES[fish_id]['sizeBand']]
        for clip_name, count in [('swim', 6), ('hit', 3), ('die', 5)]:
            folder = RESOURCES_ROOT / f'sprites/fish/ai/{fish_id}/{clip_name}'
            prefix = f'fish_{fish_id}_{clip_name}_'
            for index in range(count):
                if clip_name == 'swim':
                    image = swim_frame(subject, size, index, count)
                elif clip_name == 'hit':
                    image = hit_frame(subject, size, index)
                else:
                    image = die_frame(subject, size, index, count)
                path = folder / f'{prefix}{index + 1:02d}.png'
                save_png(path, image)
                if clip_name == 'swim' and index == 0:
                    preview_items.append((fish_id, path))
        icon_path = RESOURCES_ROOT / f'ui/icon/fish/ai/fish_{fish_id}_icon.png'
        save_png(icon_path, fit_on_canvas(subject, (128, 128), scale=0.86))
        ui_config.setdefault('fishIcons', {})[fish_id] = f'ui/icon/fish/ai/fish_{fish_id}_icon'
        entry = build_entry(fish_id)
        if fish_id in by_id:
            by_id[fish_id].clear()
            by_id[fish_id].update(entry)
        else:
            fish_config.append(entry)

    wave_groups = {
        1: ['angelfish', 'red_snapper', 'lanternfish', 'seahorse'],
        2: ['swordfish', 'jellyfish', 'manta_ray', 'moray_eel'],
        3: ['jade_carp', 'whale_shark', 'manta_ray', 'swordfish'],
    }
    for phase, ids in wave_groups.items():
        if not any(wave.get('phase') == phase and wave.get('fishIds') == ids for wave in waves):
            waves.append({
                'phase': phase,
                'fishIds': ids,
                'schoolMin': 1 if phase >= 2 else 2,
                'schoolMax': 2 if phase >= 2 else 4,
                'gap': 0.3 if phase >= 2 else 0.24,
            })

    fish_config.sort(key=lambda item: (item.get('minPhase', 1), item.get('tier', 1), item['id']))
    config_path.write_text(json.dumps(fish_config, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    wave_path.write_text(json.dumps(waves, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    ui_path.write_text(json.dumps(ui_config, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    make_preview(preview_items, PREVIEW_PATH)
    print(json.dumps({'installed': list(SELECTED.keys()), 'preview': str(PREVIEW_PATH), 'fish_count': len(fish_config), 'wave_count': len(waves)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
