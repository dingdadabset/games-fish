import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
INFERENCE = PROJECT_ROOT / 'tools/HiDream-O1-Image/inference.py'
HIDREAM_VENV_PYTHON = PROJECT_ROOT / 'tools/HiDream-O1-Image/.venv/Scripts/python.exe'
COMFYUI_PYTHON = Path('G:/study/ai/software/ComfyUI-WAN2.1/python/python.exe')
PYTHON = HIDREAM_VENV_PYTHON if HIDREAM_VENV_PYTHON.exists() else COMFYUI_PYTHON
MODEL = PROJECT_ROOT / 'models/hidream-o1-image'
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/fish_swim/hidream_10_v1'

SPECIES = [
    ('clownfish', 'orange white clownfish with glossy stripes'),
    ('blue_tang', 'electric blue tang fish with yellow tail'),
    ('lionfish', 'red and white lionfish with dramatic spines'),
    ('seahorse', 'turquoise seahorse with curled tail and delicate fins'),
    ('golden_arowana', 'golden arowana with long flowing fins'),
    ('pufferfish', 'round pearl pufferfish with tiny fins'),
    ('manta_ray', 'blue manta ray with wide elegant wings'),
    ('orca', 'small stylized orca whale with black white markings'),
    ('whale_shark', 'spotted whale shark with broad readable silhouette'),
    ('fantasy_dragonfish', 'fantasy dragon fish with elegant whiskers and fins'),
]

STYLE = (
    'one single swimming fish game sprite, exactly one fish, full body side view, facing right, '
    'unified premium arcade fishing game style, photorealistic 3D rendered creature, glossy wet scales, '
    'cinematic underwater blue rim lighting, crisp readable silhouette, centered composition, entire fish visible, '
    'isolated on clean plain pale cyan background, consistent camera angle, AAA mobile game asset, sharp focus, high detail, no text'
)

NEGATIVE = (
    'Avoid text, watermark, logo, label, cropped body, cut off head, cut off tail, multiple fish, fish school, '
    'collage, grid, front view, top view, dead fish, cooked fish, fish on plate, hook, fishing line, human hands, '
    'pedestal, stand, base, platform, floor, rocks covering body, coral covering body, heavy shadow, flat 2d icon, '
    'simple geometric placeholder, plastic toy, blurry, low resolution, extra fins, extra tail, extra eyes, deformed anatomy.'
)


def run_generate(args: argparse.Namespace) -> None:
    if not INFERENCE.exists():
        raise SystemExit(f'Missing HiDream inference.py: {INFERENCE}')
    if not MODEL.exists():
        raise SystemExit(f'Missing HiDream model path: {MODEL}')

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    manifest = []

    for index, (fish_id, description) in enumerate(SPECIES[: args.count], start=1):
        image_path = output / f'{index:02d}_{fish_id}.png'
        prompt = f'{description}, {STYLE}. {NEGATIVE}'
        command = [
            str(PYTHON),
            str(INFERENCE),
            '--model_path',
            str(MODEL),
            '--prompt',
            prompt,
            '--output_image',
            str(image_path),
            '--height',
            str(args.height),
            '--width',
            str(args.width),
            '--seed',
            str(args.seed_start + index - 1),
            '--model_type',
            args.model_type,
        ]
        print(f'[{index}/{args.count}] {fish_id}', flush=True)
        env = os.environ.copy()
        env.setdefault('PYTHONUTF8', '1')
        env.setdefault('HIDREAM_USE_FLASH_ATTN', '0')
        env.setdefault('HIDREAM_ALLOW_CUSTOM_RESOLUTION', '1')
        subprocess.run(command, check=True, cwd=str(PROJECT_ROOT), env=env)
        manifest.append({
            'id': fish_id,
            'description': description,
            'seed': args.seed_start + index - 1,
            'prompt': prompt,
            'image': str(image_path),
        })

    manifest_path = output / 'hidream_fish_manifest.json'
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding='utf-8')
    make_contact_sheet(manifest, output / 'hidream_fish_contact_sheet.jpg')
    print(manifest_path)


def make_contact_sheet(manifest: list[dict], output_path: Path) -> None:
    thumb_w, thumb_h = 320, 240
    columns = 5
    rows = (len(manifest) + columns - 1) // columns
    sheet = Image.new('RGB', (thumb_w * columns, thumb_h * rows), (30, 105, 112))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(manifest):
        image = Image.open(item['image']).convert('RGB')
        image.thumbnail((thumb_w - 24, thumb_h - 44), Image.Resampling.LANCZOS)
        x = (index % columns) * thumb_w + (thumb_w - image.width) // 2
        y = (index // columns) * thumb_h + 12
        sheet.paste(image, (x, y))
        draw.text(((index % columns) * thumb_w + 10, (index // columns) * thumb_h + thumb_h - 26), item['id'], fill=(255, 255, 255))
    sheet.save(output_path, quality=92)


def run_check(args: argparse.Namespace) -> None:
    required = [
        'config.json', 'configuration.json', 'generation_config.json', 'model.safetensors.index.json',
        *[f'model-{i:05d}-of-00008.safetensors' for i in range(1, 9)],
        'tokenizer.json', 'tokenizer_config.json', 'vocab.json', 'merges.txt',
    ]
    missing = [name for name in required if not (MODEL / name).exists()]
    print(json.dumps({
        'model': str(MODEL),
        'inference': str(INFERENCE),
        'model_complete': not missing,
        'missing': missing,
        'inference_exists': INFERENCE.exists(),
    }, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest='command', required=True)

    check = sub.add_parser('check')
    check.set_defaults(func=run_check)

    generate = sub.add_parser('generate')
    generate.add_argument('--count', type=int, default=10)
    generate.add_argument('--width', type=int, default=768)
    generate.add_argument('--height', type=int, default=768)
    generate.add_argument('--seed-start', type=int, default=260526000)
    generate.add_argument('--model-type', choices=['full', 'dev'], default='full')
    generate.add_argument('--output', default=str(DEFAULT_OUTPUT))
    generate.set_defaults(func=run_generate)

    args = parser.parse_args()
    args.func(args)


if __name__ == '__main__':
    main()
