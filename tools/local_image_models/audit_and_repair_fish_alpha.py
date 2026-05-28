import argparse
import json
import math
import shutil
import time
from collections import defaultdict, deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
RESOURCES_ROOT = PROJECT_ROOT / 'buyudaren/assets/resources'
FISH_CONFIG = RESOURCES_ROOT / 'config/fish.json'
REPORT_ROOT = PROJECT_ROOT / 'results/fish_alpha_repair'


def load_fish_frames():
    fish = json.loads(FISH_CONFIG.read_text(encoding='utf-8'))
    frames = []
    for entry in fish:
        visual = entry.get('visual', {})
        for clip_name in ('swim', 'hit', 'die'):
            clip = visual.get(clip_name)
            if not clip:
                continue
            folder = RESOURCES_ROOT / clip['folder']
            for index in range(1, clip['frameCount'] + 1):
                path = folder / f"{clip['framePrefix']}{index:02d}.png"
                if path.exists():
                    frames.append({'fish_id': entry['id'], 'clip': clip_name, 'index': index, 'path': path})
        icon = RESOURCES_ROOT / f"{visual.get('icon', '')}.png"
        if icon.exists():
            frames.append({'fish_id': entry['id'], 'clip': 'icon', 'index': 1, 'path': icon})
    return fish, frames


def border_opaque_ratio(image: Image.Image) -> float:
    image = image.convert('RGBA')
    width, height = image.size
    alpha = image.getchannel('A')
    pixels = alpha.load()
    samples = []
    band = max(2, min(width, height) // 24)
    for y in range(height):
        for x in range(width):
            if x < band or x >= width - band or y < band or y >= height - band:
                samples.append(pixels[x, y] > 24)
    return sum(samples) / max(1, len(samples))


def alpha_bbox_fill_ratio(image: Image.Image) -> float:
    alpha = image.convert('RGBA').getchannel('A')
    mask = alpha.point(lambda value: 255 if value > 24 else 0)
    bbox = mask.getbbox()
    if not bbox:
        return 0.0
    area = (bbox[2] - bbox[0]) * (bbox[3] - bbox[1])
    opaque = sum(1 for value in mask.crop(bbox).getdata() if value > 0)
    return opaque / max(1, area)


def looks_suspicious(path: Path) -> tuple[bool, dict]:
    with Image.open(path) as source:
        image = source.convert('RGBA')
    border_ratio = border_opaque_ratio(image)
    fill_ratio = alpha_bbox_fill_ratio(image)
    suspicious = border_ratio > 0.012 or fill_ratio > 0.82
    return suspicious, {'border_opaque_ratio': round(border_ratio, 4), 'alpha_bbox_fill_ratio': round(fill_ratio, 4), 'size': list(image.size)}


def median_color(samples):
    if not samples:
        return (0, 0, 0)
    return tuple(sorted(channel)[len(channel) // 2] for channel in zip(*samples))


def connected_cutout(image: Image.Image) -> Image.Image:
    image = image.convert('RGBA')
    width, height = image.size
    pixels = image.load()
    samples = []
    step = max(1, min(width, height) // 80)
    for x in range(0, width, step):
        for y in (0, height - 1):
            r, g, b, a = pixels[x, y]
            if a > 8:
                samples.append((r, g, b))
    for y in range(0, height, step):
        for x in (0, width - 1):
            r, g, b, a = pixels[x, y]
            if a > 8:
                samples.append((r, g, b))
    bg = median_color(samples)

    visited = bytearray(width * height)
    alpha = image.getchannel('A').copy()
    alpha_pixels = alpha.load()
    queue = deque()

    def color_distance(r, g, b):
        return math.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)

    def likely_flat_backdrop(r, g, b):
        pale_cyan = g > 130 and b > 135 and r < 185 and abs(g - b) < 95
        pale_white = r > 178 and g > 178 and b > 178 and max(r, g, b) - min(r, g, b) < 70
        dark_teal = b > 80 and g > 55 and r < 115 and max(r, g, b) - min(r, g, b) < 110
        return pale_cyan or pale_white or dark_teal

    def is_bg(x, y):
        r, g, b, a = pixels[x, y]
        return a <= 12 or color_distance(r, g, b) < 62 or likely_flat_backdrop(r, g, b)

    def add(x, y):
        idx = y * width + x
        if visited[idx] or not is_bg(x, y):
            return
        visited[idx] = 1
        queue.append((x, y))

    for x in range(width):
        add(x, 0)
        add(x, height - 1)
    for y in range(height):
        add(0, y)
        add(width - 1, y)

    removed = 0
    while queue:
        x, y = queue.popleft()
        if alpha_pixels[x, y] > 0:
            removed += 1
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
            if likely_flat_backdrop(r, g, b) and alpha_pixels[x, y] > 0:
                alpha_pixels[x, y] = 0
                removed += 1
            else:
                dist = color_distance(r, g, b)
                if dist < 44:
                    alpha_pixels[x, y] = 0
                elif dist < 84:
                    alpha_pixels[x, y] = min(alpha_pixels[x, y], int((dist - 44) * 6.5))

    alpha = alpha.filter(ImageFilter.GaussianBlur(0.35))
    output = image.copy()
    output.putalpha(alpha)
    return output


def enhance_rgba(image: Image.Image) -> Image.Image:
    image = image.convert('RGBA')
    alpha = image.getchannel('A')
    rgb = Image.new('RGB', image.size, (0, 0, 0))
    rgb.paste(image.convert('RGB'), mask=alpha)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.08)
    rgb = ImageEnhance.Color(rgb).enhance(1.06)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.12)
    output = rgb.convert('RGBA')
    output.putalpha(alpha)
    return output


def make_contact_sheet(samples, output_path: Path, title: str):
    thumb_w, thumb_h, label_h = 220, 135, 36
    columns = 4
    rows = max(1, math.ceil(len(samples) / columns))
    sheet = Image.new('RGB', (columns * thumb_w, rows * (thumb_h + label_h) + 32), (18, 48, 62))
    draw = ImageDraw.Draw(sheet)
    draw.text((10, 8), title, fill=(240, 250, 255))
    for index, item in enumerate(samples):
        image = Image.open(item['path']).convert('RGBA')
        bg = Image.new('RGBA', image.size, (42, 118, 126, 255))
        bg.alpha_composite(image)
        bg.thumbnail((thumb_w - 12, thumb_h - 12), Image.Resampling.LANCZOS)
        x0 = (index % columns) * thumb_w
        y0 = 32 + (index // columns) * (thumb_h + label_h)
        sheet.paste(bg.convert('RGB'), (x0 + (thumb_w - bg.width) // 2, y0 + 6 + (thumb_h - bg.height) // 2))
        label = f"{item['fish_id']} {item['clip']} {item['index']:02d}"
        draw.text((x0 + 8, y0 + thumb_h + 3), label, fill=(235, 248, 255))
    output_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(output_path, quality=92)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--repair', action='store_true')
    parser.add_argument('--targets', nargs='*')
    args = parser.parse_args()

    run_id = time.strftime('%Y%m%d_%H%M%S')
    report_dir = REPORT_ROOT / f'run_{run_id}'
    backup_dir = report_dir / 'backup'
    fish, frames = load_fish_frames()
    suspicious = []
    by_fish = defaultdict(int)
    details = []

    for item in frames:
        if args.targets and item['fish_id'] not in args.targets:
            continue
        is_bad, metrics = looks_suspicious(item['path'])
        if is_bad:
            suspicious.append(item)
            by_fish[item['fish_id']] += 1
        details.append({**{k: str(v) if k == 'path' else v for k, v in item.items()}, **metrics, 'suspicious': is_bad})

    make_contact_sheet([{'fish_id': entry['id'], 'clip': 'swim', 'index': 1, 'path': RESOURCES_ROOT / entry['visual']['swim']['folder'] / f"{entry['visual']['swim']['framePrefix']}01.png"} for entry in fish if (RESOURCES_ROOT / entry['visual']['swim']['folder'] / f"{entry['visual']['swim']['framePrefix']}01.png").exists()], report_dir / 'all_fish_swim01_audit.jpg', 'All fish swim frame 01')
    make_contact_sheet(suspicious[:80], report_dir / 'suspicious_frames_before.jpg', 'Suspicious frames before repair')

    repaired = []
    if args.repair:
        for item in suspicious:
            path = item['path']
            rel = path.relative_to(RESOURCES_ROOT)
            backup_path = backup_dir / rel
            backup_path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, backup_path)
            with Image.open(path) as source:
                output = enhance_rgba(connected_cutout(source))
            output.save(path, optimize=True)
            repaired.append(str(rel))
        make_contact_sheet(suspicious[:80], report_dir / 'suspicious_frames_after.jpg', 'Suspicious frames after repair')

    report = {
        'fish_count': len(fish),
        'frame_count': len(frames),
        'suspicious_count': len(suspicious),
        'suspicious_by_fish': dict(sorted(by_fish.items())),
        'repaired_count': len(repaired),
        'report_dir': str(report_dir),
        'backup_dir': str(backup_dir) if repaired else None,
        'audit_sheet': str(report_dir / 'all_fish_swim01_audit.jpg'),
        'before_sheet': str(report_dir / 'suspicious_frames_before.jpg'),
        'after_sheet': str(report_dir / 'suspicious_frames_after.jpg') if repaired else None,
        'details': details,
    }
    report_dir.mkdir(parents=True, exist_ok=True)
    (report_dir / 'fish_alpha_audit_report.json').write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps({k: v for k, v in report.items() if k != 'details'}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
