import json
import math
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
ROOT = PROJECT_ROOT / 'results/generated_assets/fish_swim/turtle_species_40_candidates_v1'
MAIN_MANIFEST = ROOT / 'turtle_species_40_candidates_manifest.json'
REPAIR_MANIFEST = ROOT / 'strict_repair_candidates/turtle_species_strict_repair_manifest.json'
REPAIR_ROUND2_MANIFEST = ROOT / 'repair_round2_candidates/turtle_species_repair_round2_manifest.json'
OUTPUT = ROOT / 'selected_turtle_species_review'

SELECTED = {
    'green_sea_turtle': '002',
    'hawksbill_turtle': '004',
    'loggerhead_turtle': '006',
    'leatherback_turtle': '008',
    'olive_ridley_turtle': 'R2024',
    'kemps_ridley_turtle': 'R2020',
    'flatback_turtle': 'R002',
    'diamondback_terrapin': '016',
    'red_eared_slider': '017',
    'yellow_bellied_slider': 'R2002',
    'painted_turtle': 'R010',
    'map_turtle': '024',
    'musk_turtle': '026',
    'mud_turtle': 'R2008',
    'snapping_turtle': '030',
    'alligator_snapping_turtle': '032',
    'softshell_turtle': '033',
    'spiny_softshell_turtle': 'R014',
    'matamata_turtle': '037',
    'pig_nosed_turtle': '039',
    'snake_necked_turtle': 'R2012',
    'side_necked_turtle': '044',
    'cooter_turtle': '046',
    'box_turtle': '048',
    'ornate_box_turtle': '049',
    'wood_turtle': '051',
    'spotted_turtle': '054',
    'bog_turtle': '055',
    'blandings_turtle': '057',
    'european_pond_turtle': '060',
    'reeves_turtle': '062',
    'chinese_softshell_turtle': 'R2013',
    'golden_coin_turtle': 'R018',
    'big_headed_turtle': 'R022',
    'asian_leaf_turtle': '070',
    'indian_roofed_turtle': 'R028',
    'indian_tent_turtle': '074',
    'radiated_tortoise': '075',
    'galapagos_tortoise': '077',
    'sulcata_tortoise': '079',
    'greek_tortoise': '082',
    'leopard_tortoise': '084',
    'indian_star_tortoise': '086',
    'pancake_tortoise': 'R032',
    'fantasy_crystal_turtle': '090',
}


def connected_cutout(image: Image.Image) -> Image.Image:
    image = image.convert('RGBA')
    width, height = image.size
    pixels = image.load()
    samples = []
    step = max(1, min(width, height) // 70)
    for x in range(0, width, step):
        samples.append(pixels[x, 0][:3])
        samples.append(pixels[x, height - 1][:3])
    for y in range(0, height, step):
        samples.append(pixels[0, y][:3])
        samples.append(pixels[width - 1, y][:3])
    corner_samples = [pixels[x, y][:3] for x, y in [(0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1), (width // 2, 0), (width // 2, height - 1), (0, height // 2), (width - 1, height // 2)]]
    bg = tuple(sorted(channel)[len(channel) // 2] for channel in zip(*samples))
    bg_palette = corner_samples + [bg]
    alpha = Image.new('L', image.size, 255)
    alpha_pixels = alpha.load()
    visited = bytearray(width * height)
    queue = deque()

    def min_bg_dist(r: int, g: int, b: int) -> float:
        return min(math.sqrt((r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2) for c in bg_palette)

    def likely_flat_backdrop(r: int, g: int, b: int) -> bool:
        gray = max(r, g, b) - min(r, g, b) < 46 and 88 < r < 245 and 88 < g < 245 and 88 < b < 245
        cyan = g > 130 and b > 135 and r < 185 and abs(g - b) < 84
        pale = r > 178 and g > 178 and b > 178 and max(r, g, b) - min(r, g, b) < 70
        green_screen = g > 105 and r < 125 and b < 135
        return gray or cyan or pale or green_screen

    def close_to_bg(x: int, y: int) -> bool:
        r, g, b, a = pixels[x, y]
        return a <= 8 or min_bg_dist(r, g, b) < 58 or likely_flat_backdrop(r, g, b)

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
            dist = min_bg_dist(r, g, b)
            if dist < 42:
                alpha_pixels[x, y] = 0
            elif dist < 78:
                alpha_pixels[x, y] = min(alpha_pixels[x, y], int((dist - 42) * 6.8))

    alpha = alpha.filter(ImageFilter.GaussianBlur(0.45))
    image.putalpha(alpha)
    mask = alpha.point(lambda value: 255 if value > 20 else 0)
    bbox = mask.getbbox()
    return image.crop(bbox) if bbox else image


def enhance_subject(subject: Image.Image) -> Image.Image:
    subject = subject.convert('RGBA')
    alpha = subject.getchannel('A')
    rgb = Image.new('RGB', subject.size, (0, 0, 0))
    rgb.paste(subject.convert('RGB'), mask=alpha)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.16)
    rgb = ImageEnhance.Color(rgb).enhance(1.12)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.35)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.0, percent=115, threshold=3))
    result = rgb.convert('RGBA')
    result.putalpha(alpha)
    outline_mask = alpha.point(lambda value: 255 if value > 24 else 0).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.55))
    outline = Image.new('RGBA', subject.size, (2, 18, 24, 120))
    outline.putalpha(outline_mask)
    return Image.alpha_composite(outline, result)


def fit(subject: Image.Image, size: tuple[int, int], scale: float) -> Image.Image:
    canvas = Image.new('RGBA', size, (0, 0, 0, 0))
    frame = subject.copy()
    frame.thumbnail((int(size[0] * scale), int(size[1] * scale)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(frame, ((size[0] - frame.width) // 2, (size[1] - frame.height) // 2))
    return canvas


def checker(size: tuple[int, int], cell: int = 16) -> Image.Image:
    image = Image.new('RGBA', size, (0, 0, 0, 255))
    draw = ImageDraw.Draw(image)
    for y in range(0, size[1], cell):
        for x in range(0, size[0], cell):
            color = (218, 228, 232, 255) if (x // cell + y // cell) % 2 == 0 else (126, 146, 154, 255)
            draw.rectangle((x, y, x + cell - 1, y + cell - 1), fill=color)
    return image


def make_sheet(records: list[dict], output: Path, mode: str) -> None:
    thumb_w, thumb_h, label_h = 170, 110, 44
    columns = 5
    rows = math.ceil(len(records) / columns)
    sheet = Image.new('RGB', (columns * thumb_w, rows * (thumb_h + label_h)), (12, 34, 44))
    draw = ImageDraw.Draw(sheet)
    for index, record in enumerate(records):
        image = Image.open(record['asset']).convert('RGBA')
        if mode == 'checker':
            bg = checker((640, 384))
        elif mode == 'dark':
            bg = Image.new('RGBA', (640, 384), (6, 24, 34, 255))
        else:
            bg = Image.new('RGBA', (640, 384), (34, 104, 116, 255))
        bg.alpha_composite(image)
        bg.thumbnail((thumb_w - 12, thumb_h - 12), Image.Resampling.LANCZOS)
        x0 = index % columns * thumb_w
        y0 = index // columns * (thumb_h + label_h)
        sheet.paste(bg.convert('RGB'), (x0 + (thumb_w - bg.width) // 2, y0 + 6 + (thumb_h - bg.height) // 2))
        draw.text((x0 + 6, y0 + thumb_h + 3), f"{index + 1:02d} {record['choice_id']} {record['species'][:14]}", fill=(236, 248, 255))
        draw.text((x0 + 6, y0 + thumb_h + 22), record['zh_name'][:18], fill=(178, 224, 234))
    sheet.save(output, quality=94)


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    records = (
        json.loads(MAIN_MANIFEST.read_text(encoding='utf-8'))
        + json.loads(REPAIR_MANIFEST.read_text(encoding='utf-8'))
        + json.loads(REPAIR_ROUND2_MANIFEST.read_text(encoding='utf-8'))
    )
    by_choice = {item['choice_id']: item for item in records}
    processed = []
    for index, (species, choice_id) in enumerate(SELECTED.items(), start=1):
        source_record = by_choice[choice_id]
        subject = enhance_subject(connected_cutout(Image.open(source_record['image'])))
        asset = fit(subject, (640, 384), 0.88)
        icon = fit(subject, (160, 160), 0.86)
        asset_path = OUTPUT / f'turtle_{index:02d}_{species}.png'
        icon_path = OUTPUT / f'turtle_{index:02d}_{species}_icon.png'
        asset.save(asset_path, optimize=True)
        icon.save(icon_path, optimize=True)
        processed.append({
            'index': index,
            'species': species,
            'zh_name': source_record['zh_name'],
            'choice_id': choice_id,
            'seed': source_record['seed'],
            'source': source_record['image'],
            'asset': str(asset_path),
            'icon': str(icon_path),
        })

    make_sheet(processed, OUTPUT / 'selected_turtle_species_checker_contact_sheet.jpg', 'checker')
    make_sheet(processed, OUTPUT / 'selected_turtle_species_dark_contact_sheet.jpg', 'dark')
    make_sheet(processed, OUTPUT / 'selected_turtle_species_small_contact_sheet.jpg', 'small')
    report = {
        'selected': SELECTED,
        'species_count': len(processed),
        'processed': processed,
        'checker_contact_sheet': str(OUTPUT / 'selected_turtle_species_checker_contact_sheet.jpg'),
        'dark_contact_sheet': str(OUTPUT / 'selected_turtle_species_dark_contact_sheet.jpg'),
        'small_contact_sheet': str(OUTPUT / 'selected_turtle_species_small_contact_sheet.jpg'),
    }
    (OUTPUT / 'selected_turtle_species_review_manifest.json').write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
