import json
import math
import uuid
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

PROJECT = Path('G:/it/small_produce/capture_fish')
RESOURCES = PROJECT / 'buyudaren/assets/resources'
FISH_CONFIG = RESOURCES / 'config/fish.json'
OUT = PROJECT / 'results/generated_assets/fish_swim/death_animations_v1'
DIE_FRAMES = 5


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


def alpha_bbox(img: Image.Image):
    alpha = img.getchannel('A')
    return alpha.point(lambda v: 255 if v > 8 else 0).getbbox()


def trim_subject(img: Image.Image) -> Image.Image:
    img = img.convert('RGBA')
    bbox = alpha_bbox(img)
    if bbox:
        img = img.crop(bbox)
    img = ImageEnhance.Contrast(img).enhance(1.05)
    img = ImageEnhance.Sharpness(img).enhance(1.06)
    return img


def first_png(folder: Path) -> Path | None:
    files = sorted(folder.glob('*.png'))
    return files[0] if files else None


def source_for(entry: dict) -> Path:
    swim = entry['visual']['swim']
    folder = RESOURCES / swim['folder']
    prefix = swim.get('framePrefix', '')
    preferred = folder / f'{prefix}01.png'
    if preferred.exists():
        return preferred
    fallback = first_png(folder)
    if fallback:
        return fallback
    raise FileNotFoundError(f'no swim source for {entry["id"]}: {folder}')


def die_motion(entry: dict, i: int, count: int):
    t = i / max(1, count - 1)
    size = entry.get('sizeBand', 'mid')
    boss_like = size in {'huge', 'boss'}
    mid_like = size in {'mid', 'big'} or entry.get('rarity') in {'rare', 'elite', 'legend'}
    angle = (24 if boss_like else 30 if mid_like else 18) * t
    if entry['visual'].get('facing') == 'left':
        angle *= -1
    drift_x = int((18 if boss_like else 24 if mid_like else 14) * t)
    drift_y = int((12 if boss_like else 18 if mid_like else 14) * t)
    scale = 1 - (0.22 if boss_like else 0.32 if mid_like else 0.28) * t
    alpha = 1 - (0.82 if boss_like else 0.90) * t
    flash = 1.12 if i == 0 else 1.0
    return angle, drift_x, drift_y, scale, alpha, flash


def make_die_frames(entry: dict, source_path: Path, dest_dir: Path) -> list[str]:
    source = Image.open(source_path).convert('RGBA')
    canvas_size = source.size
    subject = trim_subject(source)
    frames = []
    dest_dir.mkdir(parents=True, exist_ok=True)
    for i in range(DIE_FRAMES):
        angle, dx, dy, scale, alpha_mul, flash = die_motion(entry, i, DIE_FRAMES)
        part = subject.copy()
        if flash != 1.0:
            r, g, b, a = part.split()
            r = r.point(lambda v: min(255, int(v * flash + 16)))
            g = g.point(lambda v: min(255, int(v * flash + 16)))
            b = b.point(lambda v: min(255, int(v * flash + 16)))
            part = Image.merge('RGBA', (r, g, b, a))
        if scale != 1.0:
            part = part.resize((max(1, int(part.width * scale)), max(1, int(part.height * scale))), Image.Resampling.BICUBIC)
        if angle:
            part = part.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
        if alpha_mul != 1.0:
            r, g, b, a = part.split()
            a = a.point(lambda v: max(0, min(255, int(v * alpha_mul))))
            part.putalpha(a)
        canvas = Image.new('RGBA', canvas_size, (0, 0, 0, 0))
        x = (canvas_size[0] - part.width) // 2 + dx
        y = (canvas_size[1] - part.height) // 2 + dy
        canvas.alpha_composite(part, (x, y))
        path = dest_dir / f'fish_{entry["id"]}_die_{i + 1:02d}.png'
        canvas.save(path, optimize=True)
        write_image_meta(path)
        frames.append(path.as_posix())
    return frames


def has_usable_die(entry: dict) -> tuple[bool, list[Path]]:
    folder = RESOURCES / f'sprites/fish/ai/{entry["id"]}/die'
    files = sorted(folder.glob('*.png'))
    return len(files) >= DIE_FRAMES, files


def checker(size, cell=18):
    img = Image.new('RGB', size, (48, 54, 64))
    draw = ImageDraw.Draw(img)
    for y in range(0, size[1], cell):
        for x in range(0, size[0], cell):
            if (x // cell + y // cell) % 2 == 0:
                draw.rectangle((x, y, x + cell - 1, y + cell - 1), fill=(82, 92, 108))
    return img.convert('RGBA')


def load_font(size=12):
    try:
        return ImageFont.truetype('arial.ttf', size)
    except Exception:
        return ImageFont.load_default()


def make_action_sheet(records: list[dict]) -> Path:
    font = load_font(12)
    cell_w, cell_h, label_w = 150, 94, 245
    sheet = Image.new('RGB', (label_w + DIE_FRAMES * cell_w, len(records) * cell_h), (22, 26, 34))
    draw = ImageDraw.Draw(sheet)
    for row, rec in enumerate(records):
        y = row * cell_h
        draw.rectangle((0, y, label_w - 1, y + cell_h - 1), fill=(34, 42, 54), outline=(70, 82, 100))
        draw.text((8, y + 8), rec['id'][:30], fill=(255, 230, 150), font=font)
        draw.text((8, y + 26), f"{rec['status']} / {rec['sizeBand']} / {rec['rarity']}", fill=(205, 215, 230), font=font)
        for col, p in enumerate(rec['frames'][:DIE_FRAMES]):
            x = label_w + col * cell_w
            bg = checker((cell_w, cell_h), 14)
            img = Image.open(p).convert('RGBA')
            img.thumbnail((cell_w - 8, cell_h - 8), Image.Resampling.LANCZOS)
            bg.alpha_composite(img, ((cell_w - img.width) // 2, (cell_h - img.height) // 2))
            sheet.paste(bg.convert('RGB'), (x, y))
            draw.text((x + 4, y + 3), str(col + 1), fill=(255, 255, 255), font=font)
    out = OUT / 'action_sheet_die.jpg'
    sheet.save(out, quality=92)
    return out


def make_source_sheet(records: list[dict]) -> Path:
    font = load_font(12)
    thumb_w, thumb_h, label_h, cols = 190, 120, 34, 5
    rows = math.ceil(len(records) / cols)
    sheet = Image.new('RGB', (cols * thumb_w, rows * (thumb_h + label_h)), (24, 28, 35))
    draw = ImageDraw.Draw(sheet)
    for n, rec in enumerate(records):
        x = (n % cols) * thumb_w
        y = (n // cols) * (thumb_h + label_h)
        bg = checker((thumb_w, thumb_h), 16)
        img = Image.open(rec['source']).convert('RGBA')
        img.thumbnail((thumb_w - 14, thumb_h - 12), Image.Resampling.LANCZOS)
        bg.alpha_composite(img, ((thumb_w - img.width) // 2, (thumb_h - img.height) // 2))
        sheet.paste(bg.convert('RGB'), (x, y))
        draw.rectangle((x, y + thumb_h, x + thumb_w - 1, y + thumb_h + label_h - 1), fill=(35, 43, 54))
        draw.text((x + 5, y + thumb_h + 3), rec['id'][:22], fill=(255, 230, 150), font=font)
        draw.text((x + 5, y + thumb_h + 18), rec['status'], fill=(210, 220, 230), font=font)
    out = OUT / 'death_source_sheet.jpg'
    sheet.save(out, quality=92)
    return out


def update_config(fish: list[dict], records: list[dict]) -> None:
    by_id = {rec['id']: rec for rec in records}
    for entry in fish:
        rec = by_id.get(entry['id'])
        if not rec:
            continue
        entry.setdefault('visual', {})['die'] = {
            'folder': f'sprites/fish/ai/{entry["id"]}/die',
            'framePrefix': f'fish_{entry["id"]}_die_',
            'frameCount': DIE_FRAMES,
            'fps': 12,
            'loop': False,
        }
    FISH_CONFIG.write_text(json.dumps(fish, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    fish = json.loads(FISH_CONFIG.read_text(encoding='utf-8'))
    records = []
    for entry in fish:
        visual = entry.get('visual', {})
        if visual.get('die'):
            continue
        fish_id = entry['id']
        source = source_for(entry)
        usable, existing_files = has_usable_die(entry)
        if usable:
            frames = [p.as_posix() for p in existing_files[:DIE_FRAMES]]
            status = 'existing_die_folder'
        else:
            dest = RESOURCES / f'sprites/fish/ai/{fish_id}/die'
            frames = make_die_frames(entry, source, dest)
            status = 'generated_from_swim'
        records.append({
            'id': fish_id,
            'name': entry.get('name', fish_id),
            'sizeBand': entry.get('sizeBand'),
            'rarity': entry.get('rarity'),
            'source': source.as_posix(),
            'status': status,
            'frames': frames,
        })
    update_config(fish, records)
    manifest = {
        'fishCount': len(fish),
        'addedDieConfigCount': len(records),
        'generatedCount': sum(1 for rec in records if rec['status'] == 'generated_from_swim'),
        'existingFolderConfigCount': sum(1 for rec in records if rec['status'] == 'existing_die_folder'),
        'frameCount': DIE_FRAMES,
        'records': records,
    }
    manifest_path = OUT / 'death_actions_manifest.json'
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    source_sheet = make_source_sheet(records) if records else None
    action_sheet = make_action_sheet(records) if records else None
    print(json.dumps({
        'addedDieConfigCount': len(records),
        'generatedCount': manifest['generatedCount'],
        'existingFolderConfigCount': manifest['existingFolderConfigCount'],
        'manifest': manifest_path.as_posix(),
        'sourceSheet': source_sheet.as_posix() if source_sheet else '',
        'actionSheet': action_sheet.as_posix() if action_sheet else '',
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
