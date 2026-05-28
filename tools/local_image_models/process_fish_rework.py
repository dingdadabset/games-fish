import argparse
import json
import math
import shutil
import uuid
from pathlib import Path

from PIL import Image, ImageChops, ImageEnhance, ImageFilter

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
RESOURCES_ROOT = PROJECT_ROOT / 'buyudaren/assets/resources'
CONFIG_PATH = RESOURCES_ROOT / 'config/fish.json'
UI_CONFIG_PATH = RESOURCES_ROOT / 'config/ui.json'
COMFY_OUTPUT_ROOT = Path('G:/study/ai/software/ComfyUI-WAN2.1/ComfyUI/output')

TARGETS = [
    'clown',
    'blue_tang',
    'puffer',
    'lantern',
    'turtle',
    'shark',
    'ray',
    'octopus',
    'crab',
    'jelly',
    'angelfish',
    'seahorse',
    'lionfish',
    'eel',
    'dragon',
]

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


def cutout(image: Image.Image) -> Image.Image:
    image = image.convert('RGBA')
    width, height = image.size
    samples = []
    for x, y in [(0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1), (width // 2, 0), (width // 2, height - 1)]:
        samples.append(image.getpixel((x, y))[:3])
    bg = tuple(sorted(channel)[len(channel) // 2] for channel in zip(*samples))
    pixels = image.load()
    alpha = Image.new('L', image.size, 0)
    alpha_pixels = alpha.load()
    for y in range(height):
        for x in range(width):
            r, g, b, a = pixels[x, y]
            dist = math.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)
            value = int(max(0, min(255, (dist - 24) * 5.5)))
            alpha_pixels[x, y] = min(value, a)
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.8))
    mask = alpha.point(lambda value: 255 if value > 18 else 0)
    bbox = mask.getbbox()
    if bbox:
        image.putalpha(alpha)
        image = image.crop(bbox)
    return image


def fit_on_canvas(subject: Image.Image, size: tuple[int, int], scale: float = 0.9, offset=(0, 0), angle=0) -> Image.Image:
    canvas = Image.new('RGBA', size, (0, 0, 0, 0))
    subject = subject.convert('RGBA')
    if angle:
        subject = subject.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
    max_width = int(size[0] * scale)
    max_height = int(size[1] * scale)
    subject.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)
    x = (size[0] - subject.width) // 2 + offset[0]
    y = (size[1] - subject.height) // 2 + offset[1]
    canvas.alpha_composite(subject, (x, y))
    return canvas


def swim_frame(subject: Image.Image, size: tuple[int, int], index: int, count: int) -> Image.Image:
    phase = index / count * math.tau
    scale_x = 1 + math.sin(phase) * 0.025
    scale_y = 1 - math.sin(phase) * 0.018
    offset_x = int(math.cos(phase) * size[0] * 0.01)
    offset_y = int(math.sin(phase * 1.2) * size[1] * 0.018)
    frame = subject.resize((max(1, int(subject.width * scale_x)), max(1, int(subject.height * scale_y))), Image.Resampling.BICUBIC)
    return fit_on_canvas(frame, size, scale=0.9, offset=(offset_x, offset_y), angle=math.sin(phase) * 1.2)


def hit_frame(subject: Image.Image, size: tuple[int, int], index: int) -> Image.Image:
    frame = fit_on_canvas(subject, size, scale=0.9, offset=(index * 6 - 6, 0), angle=(-1, 1, -0.5)[index])
    overlay = Image.new('RGBA', size, (255, 255, 255, (120, 70, 35)[index]))
    return Image.alpha_composite(frame, overlay)


def die_frame(subject: Image.Image, size: tuple[int, int], index: int, count: int) -> Image.Image:
    alpha_scale = 1 - index / count * 0.72
    frame = fit_on_canvas(subject, size, scale=0.9 - index * 0.035, offset=(index * 8, index * 5), angle=8 + index * 10)
    r, g, b, a = frame.split()
    a = a.point(lambda value: int(value * alpha_scale))
    frame.putalpha(a)
    return frame


def save_icon(subject: Image.Image, icon_path: Path) -> None:
    icon_path.parent.mkdir(parents=True, exist_ok=True)
    icon = fit_on_canvas(subject, (128, 128), scale=0.86)
    icon.save(icon_path)
    write_image_meta(icon_path)


def load_generation_results(path: Path) -> dict[str, Path]:
    data = json.loads(path.read_text(encoding='utf-8'))
    result = {}
    for item in data:
        images = item.get('images') or []
        if images:
            result[item['id']] = Path(images[0])
    return result


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--results', default=str(PROJECT_ROOT / 'results/rework3d_generation_results.json'))
    parser.add_argument('--targets', nargs='*', default=TARGETS)
    args = parser.parse_args()

    generated = load_generation_results(Path(args.results))
    fish_config = json.loads(CONFIG_PATH.read_text(encoding='utf-8'))
    ui_config = json.loads(UI_CONFIG_PATH.read_text(encoding='utf-8'))
    by_id = {entry['id']: entry for entry in fish_config}
    processed = []

    for fish_id in args.targets:
        if fish_id not in generated:
            print(f'skip {fish_id}: no generated image')
            continue
        entry = by_id[fish_id]
        visual = entry['visual']
        size = CANVAS_BY_SIZE.get(entry.get('sizeBand', 'mid'), (640, 384))
        subject = cutout(Image.open(generated[fish_id]))
        visual['facing'] = 'right'

        for clip_name, count in [('swim', 6), ('hit', 3), ('die', 5)]:
            clip = visual[clip_name]
            folder = RESOURCES_ROOT / clip['folder']
            folder.mkdir(parents=True, exist_ok=True)
            prefix = clip['framePrefix']
            for i in range(count):
                if clip_name == 'swim':
                    frame = swim_frame(subject, size, i, count)
                elif clip_name == 'hit':
                    frame = hit_frame(subject, size, i)
                else:
                    frame = die_frame(subject, size, i, count)
                path = folder / f'{prefix}{i + 1:02d}.png'
                frame.save(path)
                write_image_meta(path)

        icon_rel = visual['icon']
        save_icon(subject, RESOURCES_ROOT / f'{icon_rel}.png')
        ui_config.setdefault('fishIcons', {})[fish_id] = icon_rel
        processed.append(fish_id)

    CONFIG_PATH.write_text(json.dumps(fish_config, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    UI_CONFIG_PATH.write_text(json.dumps(ui_config, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print('processed:', ', '.join(processed))


if __name__ == '__main__':
    main()
