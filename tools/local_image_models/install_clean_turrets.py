import json
import math
import shutil
import time
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
RESOURCES_ROOT = PROJECT_ROOT / 'buyudaren/assets/resources'
MANIFEST = PROJECT_ROOT / 'results/generated_assets/turrets/sdxl_clean_bg_turrets_v1/clean_turret_candidates_manifest.json'
OUTPUT_DIR = PROJECT_ROOT / 'results/generated_assets/turrets/sdxl_clean_bg_turrets_v1'

SELECTED = {
    1: '004',
    2: '010',
    3: '018',
    4: '024',
    5: '028',
}

TARGETS = {
    1: {
        'base': RESOURCES_ROOT / 'sprites/cannon/ai/aqua_dragon/cannon_aqua_dragon_base.png',
        'icon': RESOURCES_ROOT / 'ui/icon/cannon/ai/cannon_aqua_dragon_icon.png',
    },
    2: {
        'base': RESOURCES_ROOT / 'sprites/cannon/ai/coral_plasma/cannon_coral_plasma_base.png',
        'icon': RESOURCES_ROOT / 'ui/icon/cannon/ai/cannon_coral_plasma_icon.png',
    },
    3: {
        'base': RESOURCES_ROOT / 'sprites/cannon/ai/abyss_shark/cannon_abyss_shark_base.png',
        'icon': RESOURCES_ROOT / 'ui/icon/cannon/ai/cannon_abyss_shark_icon.png',
    },
    4: {
        'base': RESOURCES_ROOT / 'sprites/cannon/lv4/cannon_lv4_base.png',
        'icon': RESOURCES_ROOT / 'ui/icon/cannon/cannon_lv4_icon.png',
    },
    5: {
        'base': RESOURCES_ROOT / 'sprites/cannon/lv5/cannon_lv5_base.png',
        'icon': RESOURCES_ROOT / 'ui/icon/cannon/cannon_lv5_icon.png',
    },
}


def remove_plain_background(image: Image.Image) -> Image.Image:
    image = image.convert('RGBA')
    width, height = image.size
    pixels = image.load()
    corners = [pixels[x, y][:3] for x, y in [(0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1), (width // 2, 0), (width // 2, height - 1), (0, height // 2), (width - 1, height // 2)]]
    bg = tuple(sorted(channel)[len(channel) // 2] for channel in zip(*corners))
    alpha = image.getchannel('A').copy()
    alpha_pixels = alpha.load()
    visited = bytearray(width * height)
    queue = deque()

    def dist(r: int, g: int, b: int) -> float:
        return math.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)

    def similar_to_bg(x: int, y: int) -> bool:
        r, g, b, a = pixels[x, y]
        flat_gray = abs(r - g) < 26 and abs(g - b) < 26 and 95 < r < 245
        flat_cyan = g > 105 and b > 105 and abs(g - b) < 70 and r < 185
        return a <= 8 or dist(r, g, b) < 52 or flat_gray or flat_cyan

    def add(x: int, y: int) -> None:
        idx = y * width + x
        if visited[idx] or not similar_to_bg(x, y):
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
        x, y = queue.popleft()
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
            if visited[y * width + x]:
                continue
            r, g, b, a = pixels[x, y]
            d = dist(r, g, b)
            if d < 38:
                alpha_pixels[x, y] = 0
            elif d < 72:
                alpha_pixels[x, y] = min(alpha_pixels[x, y], int((d - 38) * 7.5))

    alpha = alpha.filter(ImageFilter.GaussianBlur(0.35))
    output = image.copy()
    output.putalpha(alpha)
    bbox = alpha.point(lambda value: 255 if value > 18 else 0).getbbox()
    return output.crop(bbox) if bbox else output


def add_readability(subject: Image.Image) -> Image.Image:
    subject = subject.convert('RGBA')
    alpha = subject.getchannel('A')
    rgb = Image.new('RGB', subject.size, (0, 0, 0))
    rgb.paste(subject.convert('RGB'), mask=alpha)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.16)
    rgb = ImageEnhance.Color(rgb).enhance(1.08)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.25)
    subject = rgb.convert('RGBA')
    subject.putalpha(alpha)

    outline_mask = alpha.point(lambda value: 255 if value > 24 else 0).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1.2))
    glow_mask = alpha.point(lambda value: 210 if value > 24 else 0).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(5))
    canvas = Image.new('RGBA', subject.size, (0, 0, 0, 0))
    canvas.alpha_composite(Image.new('RGBA', subject.size, (0, 210, 255, 72)), (0, 0))
    canvas.putalpha(glow_mask)
    outline = Image.new('RGBA', subject.size, (2, 20, 32, 185))
    outline.putalpha(outline_mask)
    result = Image.alpha_composite(canvas, outline)
    result.alpha_composite(subject)
    return result


def fit(subject: Image.Image, size: int, scale: float) -> Image.Image:
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    frame = subject.copy()
    frame.thumbnail((int(size * scale), int(size * scale)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(frame, ((size - frame.width) // 2, (size - frame.height) // 2))
    return canvas


def make_preview(records: list[dict], output: Path) -> None:
    thumb = 220
    label_h = 34
    sheet = Image.new('RGB', (thumb * len(records), thumb + label_h), (16, 48, 58))
    draw = ImageDraw.Draw(sheet)
    for index, record in enumerate(records):
        image = Image.open(record['target']).convert('RGBA')
        bg = Image.new('RGBA', image.size, (34, 112, 124, 255))
        bg.alpha_composite(image)
        bg.thumbnail((thumb - 12, thumb - 12), Image.Resampling.LANCZOS)
        x0 = index * thumb
        sheet.paste(bg.convert('RGB'), (x0 + (thumb - bg.width) // 2, 6 + (thumb - bg.height) // 2))
        draw.text((x0 + 8, thumb + 4), f"L{record['level']} source {record['choice_id']}", fill=(238, 250, 255))
    sheet.save(output, quality=92)


def main() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding='utf-8'))
    by_choice = {item['choice_id']: item for item in manifest}
    backup_root = OUTPUT_DIR / f'backup_previous_cannon_{time.strftime("%Y%m%d_%H%M%S")}'
    installed = []

    for level, choice_id in SELECTED.items():
        source = Path(by_choice[choice_id]['image'])
        subject = add_readability(remove_plain_background(Image.open(source)))
        base = fit(subject, 512, 0.9)
        icon = fit(subject, 128, 0.86)
        for key, image in [('base', base), ('icon', icon)]:
            target = TARGETS[level][key]
            target.parent.mkdir(parents=True, exist_ok=True)
            if target.exists():
                backup = backup_root / target.relative_to(RESOURCES_ROOT)
                backup.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(target, backup)
            image.save(target, optimize=True)
        installed.append({'level': level, 'choice_id': choice_id, 'source': str(source), 'target': str(TARGETS[level]['base'])})

    preview = OUTPUT_DIR / 'installed_clean_turrets_preview.jpg'
    make_preview(installed, preview)
    report = {
        'selected': SELECTED,
        'installed': installed,
        'preview': str(preview),
        'backup': str(backup_root),
    }
    (OUTPUT_DIR / 'installed_clean_turrets_manifest.json').write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
