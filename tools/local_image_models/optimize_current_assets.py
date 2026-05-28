import json
import math
import shutil
import time
from collections import Counter, deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
RESOURCES_ROOT = PROJECT_ROOT / 'buyudaren/assets/resources'
REPORT_ROOT = PROJECT_ROOT / 'results/asset_optimization'
IMAGE_EXTS = {'.png', '.jpg', '.jpeg', '.webp'}


def kind_for(rel: str) -> str:
    if rel.startswith('sprites/common/shadow'):
        return 'shadow'
    if rel.startswith('sprites/fish/') or rel.startswith('ui/icon/fish/') or '/fish/' in rel:
        return 'fish'
    if 'background' in rel or 'map' in rel or 'scene' in rel:
        return 'background'
    if 'cannon' in rel or 'bullet' in rel or 'net' in rel:
        return 'weapon'
    if 'effect' in rel or 'effects' in rel:
        return 'effect'
    return 'other'


def median_color(samples: list[tuple[int, int, int]]) -> tuple[int, int, int]:
    if not samples:
        return (0, 0, 0)
    cols = list(zip(*samples))
    return tuple(sorted(channel)[len(channel) // 2] for channel in cols[:3])


def border_bg_color(image: Image.Image) -> tuple[int, int, int]:
    width, height = image.size
    pixels = image.load()
    samples = []
    step = max(1, min(width, height) // 64)
    for x in range(0, width, step):
        for y in (0, height - 1):
            r, g, b, a = pixels[x, y]
            if a > 16:
                samples.append((r, g, b))
    for y in range(0, height, step):
        for x in (0, width - 1):
            r, g, b, a = pixels[x, y]
            if a > 16:
                samples.append((r, g, b))
    return median_color(samples)


def color_distance(color: tuple[int, int, int], bg: tuple[int, int, int]) -> float:
    return math.sqrt((color[0] - bg[0]) ** 2 + (color[1] - bg[1]) ** 2 + (color[2] - bg[2]) ** 2)


def remove_connected_bg(image: Image.Image) -> tuple[Image.Image, int]:
    image = image.convert('RGBA')
    width, height = image.size
    if width * height > 2_500_000:
        return image, 0

    pixels = image.load()
    bg = border_bg_color(image)
    if max(bg) < 120:
        return image, 0

    threshold = 54
    visited = bytearray(width * height)
    queue: deque[tuple[int, int]] = deque()

    def add(x: int, y: int) -> None:
        idx = y * width + x
        if visited[idx]:
            return
        r, g, b, a = pixels[x, y]
        if a <= 8 or color_distance((r, g, b), bg) <= threshold:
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
        r, g, b, a = pixels[x, y]
        if a > 0:
            pixels[x, y] = (r, g, b, 0)
            removed += 1
        if x > 0:
            add(x - 1, y)
        if x + 1 < width:
            add(x + 1, y)
        if y > 0:
            add(x, y - 1)
        if y + 1 < height:
            add(x, y + 1)

    if removed:
        alpha = image.getchannel('A').filter(ImageFilter.GaussianBlur(0.35))
        alpha = alpha.point(lambda value: 0 if value < 16 else min(255, int(value * 1.04)))
        image.putalpha(alpha)
    return image, removed


def enhance_rgba(
    image: Image.Image,
    contrast: float = 1.08,
    color: float = 1.08,
    sharpness: float = 1.18,
    brightness: float = 1.0,
) -> Image.Image:
    image = image.convert('RGBA')
    alpha = image.getchannel('A')
    rgb = Image.new('RGB', image.size, (0, 0, 0))
    rgb.paste(image.convert('RGB'), mask=alpha)
    rgb = ImageEnhance.Contrast(rgb).enhance(contrast)
    rgb = ImageEnhance.Color(rgb).enhance(color)
    rgb = ImageEnhance.Brightness(rgb).enhance(brightness)
    rgb = ImageEnhance.Sharpness(rgb).enhance(sharpness)
    output = rgb.convert('RGBA')
    output.putalpha(alpha)
    return output


def alpha_scale(image: Image.Image, factor: float) -> Image.Image:
    image = image.convert('RGBA')
    r, g, b, a = image.split()
    image.putalpha(a.point(lambda value: int(value * factor)))
    return image


def optimize(path: Path, kind: str) -> tuple[Image.Image, int]:
    with Image.open(path) as source:
        image = source.convert('RGBA') if path.suffix.lower() == '.png' else source.convert('RGB')

    removed = 0
    if kind == 'fish':
        image, removed = remove_connected_bg(image)
        image = enhance_rgba(image, contrast=1.10, color=1.12, sharpness=1.22)
    elif kind == 'shadow':
        image = alpha_scale(image, 0.62)
    elif kind == 'background':
        image = image.convert('RGB')
        image = ImageEnhance.Contrast(image).enhance(1.07)
        image = ImageEnhance.Color(image).enhance(1.06)
        image = ImageEnhance.Sharpness(image).enhance(1.14)
    elif kind == 'effect':
        image = enhance_rgba(image, contrast=1.10, color=1.10, sharpness=1.18)
    elif kind == 'weapon':
        image = enhance_rgba(image, contrast=1.08, color=1.08, sharpness=1.20)
    else:
        image = enhance_rgba(image, contrast=1.04, color=1.04, sharpness=1.10)
    return image, removed


def save_image(image: Image.Image, path: Path) -> None:
    if path.suffix.lower() in {'.jpg', '.jpeg'}:
        image.convert('RGB').save(path, quality=94, optimize=True)
    else:
        image.save(path, optimize=True)


def make_contact_sheet(sample_pairs: list[tuple[Path, Path, str, str]], output_path: Path) -> None:
    thumb_w, thumb_h = 180, 120
    label_h = 34
    sheet = Image.new('RGB', (thumb_w * 2, len(sample_pairs) * (thumb_h + label_h)), (18, 38, 48))
    draw = ImageDraw.Draw(sheet)
    for index, (before_path, after_path, rel, kind) in enumerate(sample_pairs):
        y0 = index * (thumb_h + label_h)
        for column, path in enumerate((before_path, after_path)):
            image = Image.open(path).convert('RGBA')
            background = Image.new('RGBA', image.size, (35, 94, 108, 255))
            background.alpha_composite(image)
            background.thumbnail((thumb_w - 12, thumb_h - 12), Image.Resampling.LANCZOS)
            x = column * thumb_w + (thumb_w - background.width) // 2
            y = y0 + 6 + (thumb_h - background.height) // 2
            sheet.paste(background.convert('RGB'), (x, y))
        draw.text((6, y0 + thumb_h + 2), f'{kind}: {rel[-54:]}', fill=(230, 245, 250))
    sheet.save(output_path, quality=92)


def main() -> None:
    run_id = time.strftime('%Y%m%d_%H%M%S')
    backup_root = REPORT_ROOT / f'backup_{run_id}'
    report_dir = REPORT_ROOT / f'run_{run_id}'
    report_dir.mkdir(parents=True, exist_ok=True)

    paths = [path for path in RESOURCES_ROOT.rglob('*') if path.suffix.lower() in IMAGE_EXTS]
    changed = []
    skipped = []
    by_kind = Counter()
    sample_pairs = []

    for path in paths:
        rel = path.relative_to(RESOURCES_ROOT).as_posix()
        kind = kind_for(rel)
        by_kind[kind] += 1
        try:
            with Image.open(path) as before:
                before_rgba = before.convert('RGBA')
                before_bytes = before_rgba.tobytes()
                before_size = before.size
            after, removed = optimize(path, kind)
            if after.size != before_size:
                skipped.append({'path': rel, 'reason': 'size_changed'})
                continue
            if after.convert('RGBA').tobytes() == before_bytes:
                continue
            backup_path = backup_root / rel
            backup_path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, backup_path)
            save_image(after, path)
            changed.append({'path': rel, 'kind': kind, 'size': list(after.size), 'removed_bg_pixels': removed})
            if len(sample_pairs) < 24 and kind in {'fish', 'weapon', 'background', 'effect'}:
                sample_pairs.append((backup_path, path, rel, kind))
        except Exception as exc:
            skipped.append({'path': rel, 'reason': f'{type(exc).__name__}: {exc}'})

    sheet_path = None
    if sample_pairs:
        sheet_path = report_dir / 'asset_optimization_before_after.jpg'
        make_contact_sheet(sample_pairs, sheet_path)

    report = {
        'resources_root': str(RESOURCES_ROOT),
        'backup_root': str(backup_root),
        'report_dir': str(report_dir),
        'total_images': len(paths),
        'counts_by_kind': dict(by_kind),
        'changed_count': len(changed),
        'skipped_count': len(skipped),
        'changed_by_kind': dict(Counter(item['kind'] for item in changed)),
        'sample_sheet': str(sheet_path) if sheet_path else None,
        'changed': changed,
        'skipped': skipped,
    }
    (report_dir / 'asset_optimization_report.json').write_text(
        json.dumps(report, indent=2, ensure_ascii=False),
        encoding='utf-8',
    )
    print(json.dumps({
        'total_images': report['total_images'],
        'counts_by_kind': report['counts_by_kind'],
        'changed_count': report['changed_count'],
        'skipped_count': report['skipped_count'],
        'changed_by_kind': report['changed_by_kind'],
        'backup_root': report['backup_root'],
        'report_dir': report['report_dir'],
        'sample_sheet': report['sample_sheet'],
    }, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
