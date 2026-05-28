import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
CANDIDATE_DIR = PROJECT_ROOT / 'results/generated_assets/fish_swim/turtle_species_40_candidates_v1'
MANIFEST = CANDIDATE_DIR / 'turtle_species_40_candidates_manifest.json'
REVIEW_DIR = CANDIDATE_DIR / 'paged_review'


def make_page(items: list[dict], output: Path) -> None:
    thumb_w, thumb_h, label_h = 300, 190, 46
    columns = 3
    rows = math.ceil(len(items) / columns)
    sheet = Image.new('RGB', (columns * thumb_w, rows * (thumb_h + label_h)), (14, 48, 58))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['image']).convert('RGBA')
        bg = Image.new('RGBA', image.size, (226, 248, 252, 255))
        bg.alpha_composite(image)
        bg.thumbnail((thumb_w - 18, thumb_h - 18), Image.Resampling.LANCZOS)
        x0 = index % columns * thumb_w
        y0 = index // columns * (thumb_h + label_h)
        sheet.paste(bg.convert('RGB'), (x0 + (thumb_w - bg.width) // 2, y0 + 8 + (thumb_h - bg.height) // 2))
        draw.text((x0 + 8, y0 + thumb_h + 4), f"{item['choice_id']} {item['species']}", fill=(238, 250, 255))
        draw.text((x0 + 8, y0 + thumb_h + 23), f"{item['zh_name']} seed {item['seed']}", fill=(178, 224, 234))
    sheet.save(output, quality=94)


def main() -> None:
    REVIEW_DIR.mkdir(parents=True, exist_ok=True)
    records = json.loads(MANIFEST.read_text(encoding='utf-8'))
    page_size = 18
    outputs = []
    for page_index in range(math.ceil(len(records) / page_size)):
        page = records[page_index * page_size:(page_index + 1) * page_size]
        output = REVIEW_DIR / f'turtle_candidates_page_{page_index + 1:02d}.jpg'
        make_page(page, output)
        outputs.append(str(output))
    (REVIEW_DIR / 'paged_review_manifest.json').write_text(json.dumps({'pages': outputs}, indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps({'pages': outputs}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
