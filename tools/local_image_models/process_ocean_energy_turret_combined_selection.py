import json
import math
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
OUTPUT_DIR = PROJECT_ROOT / 'results/generated_assets/turrets/ocean_energy_10levels_v1'
MAIN_MANIFEST = OUTPUT_DIR / 'ocean_energy_turret_candidates_manifest.json'
REPAIR_MANIFEST = OUTPUT_DIR / 'repair_candidates/repair_turret_candidates_manifest.json'
STRICT_REPAIR_MANIFEST = OUTPUT_DIR / 'strict_repair_candidates/strict_repair_turret_candidates_manifest.json'
L7_RERUN_MANIFEST = OUTPUT_DIR / 'l7_rerun_candidates/l7_rerun_candidates_manifest.json'
PROCESSED_DIR = OUTPUT_DIR / 'selected_final_review'

SELECTED = {
    1: '001',
    2: 'S005',
    3: 'S020',
    4: '032',
    5: '038',
    6: 'S021',
    7: 'L7R012',
    8: '064',
    9: '065',
    10: '077',
}


def remove_plain_background(image: Image.Image) -> Image.Image:
    image = image.convert('RGBA')
    width, height = image.size
    pixels = image.load()
    sample_points = [
        (0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1),
        (width // 2, 0), (width // 2, height - 1), (0, height // 2), (width - 1, height // 2),
    ]
    corners = [pixels[x, y][:3] for x, y in sample_points]
    bg = tuple(sorted(channel)[len(channel) // 2] for channel in zip(*corners))
    alpha = image.getchannel('A').copy()
    alpha_pixels = alpha.load()
    visited = bytearray(width * height)
    queue = deque()

    def dist(r: int, g: int, b: int) -> float:
        return math.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)

    def similar_to_bg(x: int, y: int) -> bool:
        r, g, b, a = pixels[x, y]
        flat_gray = abs(r - g) < 28 and abs(g - b) < 28 and 85 < r < 248
        flat_cyan = g > 105 and b > 105 and abs(g - b) < 75 and r < 190
        flat_green = g > 145 and r < 145 and b < 165
        saturated_magenta = r > 150 and b > 140 and g < 90
        return a <= 8 or dist(r, g, b) < 62 or flat_gray or flat_cyan or flat_green or saturated_magenta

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
            if d < 40:
                alpha_pixels[x, y] = 0
            elif d < 84:
                alpha_pixels[x, y] = min(alpha_pixels[x, y], int((d - 40) * 5.8))

    alpha = alpha.filter(ImageFilter.GaussianBlur(0.35))
    output = image.copy()
    output.putalpha(alpha)
    bbox = alpha.point(lambda value: 255 if value > 20 else 0).getbbox()
    return output.crop(bbox) if bbox else output


def add_readability(subject: Image.Image) -> Image.Image:
    subject = subject.convert('RGBA')
    alpha = subject.getchannel('A')
    rgb = Image.new('RGB', subject.size, (0, 0, 0))
    rgb.paste(subject.convert('RGB'), mask=alpha)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.14)
    rgb = ImageEnhance.Color(rgb).enhance(1.08)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.22)
    subject = rgb.convert('RGBA')
    subject.putalpha(alpha)

    outline_mask = alpha.point(lambda value: 255 if value > 24 else 0).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(0.8))
    outline = Image.new('RGBA', subject.size, (2, 18, 28, 150))
    outline.putalpha(outline_mask)
    return Image.alpha_composite(outline, subject)


def fit(subject: Image.Image, size: int, scale: float) -> Image.Image:
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    frame = subject.copy()
    frame.thumbnail((int(size * scale), int(size * scale)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(frame, ((size - frame.width) // 2, (size - frame.height) // 2))
    return canvas


def checker(size: int, cell: int = 16) -> Image.Image:
    image = Image.new('RGBA', (size, size), (0, 0, 0, 255))
    draw = ImageDraw.Draw(image)
    for y in range(0, size, cell):
        for x in range(0, size, cell):
            color = (220, 228, 232, 255) if (x // cell + y // cell) % 2 == 0 else (130, 146, 156, 255)
            draw.rectangle((x, y, x + cell - 1, y + cell - 1), fill=color)
    return image


def make_sheet(records: list[dict], output: Path, mode: str) -> None:
    thumb = 170
    label_h = 42
    columns = 5
    rows = 2
    sheet = Image.new('RGB', (columns * thumb, rows * (thumb + label_h)), (12, 32, 42))
    draw = ImageDraw.Draw(sheet)
    for index, record in enumerate(records):
        image = Image.open(record['asset']).convert('RGBA')
        if mode == 'checker':
            bg = checker(512)
        elif mode == 'dark':
            bg = Image.new('RGBA', (512, 512), (8, 26, 36, 255))
        else:
            bg = Image.new('RGBA', (512, 512), (34, 110, 122, 255))
        bg.alpha_composite(image)
        bg.thumbnail((thumb - 12, thumb - 12), Image.Resampling.LANCZOS)
        x0 = index % columns * thumb
        y0 = index // columns * (thumb + label_h)
        sheet.paste(bg.convert('RGB'), (x0 + (thumb - bg.width) // 2, y0 + 6 + (thumb - bg.height) // 2))
        draw.text((x0 + 8, y0 + thumb + 4), f"L{record['level']:02d} {record['choice_id']}", fill=(236, 248, 255))
    sheet.save(output, quality=94)


def main() -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    records = (
        json.loads(MAIN_MANIFEST.read_text(encoding='utf-8'))
        + json.loads(REPAIR_MANIFEST.read_text(encoding='utf-8'))
        + json.loads(STRICT_REPAIR_MANIFEST.read_text(encoding='utf-8'))
        + json.loads(L7_RERUN_MANIFEST.read_text(encoding='utf-8'))
    )
    by_choice = {item['choice_id']: item for item in records}
    processed = []

    for level, choice_id in SELECTED.items():
        source_record = by_choice[choice_id]
        tier = source_record.get('tier', f'l7_rerun_variant_{source_record.get("prompt_variant", "unknown")}')
        source = Path(source_record['image'])
        subject = add_readability(remove_plain_background(Image.open(source)))
        asset = fit(subject, 512, 0.9)
        icon = fit(subject, 160, 0.88)
        asset_path = PROCESSED_DIR / f'turret_{level:02d}_{tier}.png'
        icon_path = PROCESSED_DIR / f'turret_{level:02d}_{tier}_icon.png'
        asset.save(asset_path, optimize=True)
        icon.save(icon_path, optimize=True)
        processed.append({
            'level': level,
            'choice_id': choice_id,
            'tier': tier,
            'seed': source_record['seed'],
            'source': str(source),
            'asset': str(asset_path),
            'icon': str(icon_path),
        })

    make_sheet(processed, PROCESSED_DIR / 'selected_turrets_checker_contact_sheet.jpg', 'checker')
    make_sheet(processed, PROCESSED_DIR / 'selected_turrets_dark_contact_sheet.jpg', 'dark')
    make_sheet(processed, PROCESSED_DIR / 'selected_turrets_small_contact_sheet.jpg', 'small')
    report = {
        'selected': SELECTED,
        'processed': processed,
        'checker_contact_sheet': str(PROCESSED_DIR / 'selected_turrets_checker_contact_sheet.jpg'),
        'dark_contact_sheet': str(PROCESSED_DIR / 'selected_turrets_dark_contact_sheet.jpg'),
        'small_contact_sheet': str(PROCESSED_DIR / 'selected_turrets_small_contact_sheet.jpg'),
    }
    (PROCESSED_DIR / 'selected_turrets_review_manifest.json').write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
