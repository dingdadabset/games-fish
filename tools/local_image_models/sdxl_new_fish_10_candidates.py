import argparse
import json
import time
import urllib.request
import uuid
from pathlib import Path

from PIL import Image, ImageDraw

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
COMFYUI_ROOT = Path('G:/study/ai/software/ComfyUI-WAN2.1/ComfyUI')
OUTPUT_ROOT = COMFYUI_ROOT / 'output'
DEFAULT_API = 'http://127.0.0.1:8188'
DEFAULT_MODEL = 'sd_xl_base_1.0.safetensors'
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/fish_swim/new_species_10_candidates_v1'

SPECIES = [
    ('lanternfish', 'deep sea lanternfish, compact body, glowing blue lure, dark glossy skin with cyan bioluminescent dots'),
    ('manta_ray', 'elegant blue manta ray, wide wing fins, smooth glossy back, friendly arcade silhouette'),
    ('angelfish', 'golden angelfish, tall triangular body, long elegant fins, pearlescent scales'),
    ('seahorse', 'turquoise fantasy seahorse, curled tail, delicate crown, readable side silhouette'),
    ('moray_eel', 'green moray eel, long curved body, sharp arcade expression, glossy skin'),
    ('whale_shark', 'spotted whale shark, broad gentle body, white dot pattern, premium boss fish silhouette'),
    ('swordfish', 'silver blue swordfish, long pointed bill, streamlined fast body, metallic glossy scales'),
    ('jellyfish', 'crystal jellyfish, translucent bell, short readable tentacles, cyan violet glow'),
    ('jade_carp', 'jade green koi carp, gold accents, flowing fins, lucky treasure fish feeling'),
    ('red_snapper', 'ruby red snapper, strong oval body, bright scales, clean readable arcade fish'),
]

STYLE = (
    'one single swimming fish game sprite, exactly one fish, full body side view, facing right, '
    'slightly curved dynamic swimming pose, fins extended, entire creature visible, centered composition, '
    'floating in empty space, isolated cutout on perfectly plain solid pale cyan background, transparent PNG style asset, '
    'studio product render, no environment, unified premium arcade fishing game style, '
    'photorealistic 3D rendered creature, vivid glossy wet scales or glossy wet skin, realistic subsurface scattering, '
    'studio blue rim lighting, high contrast readable silhouette, consistent camera angle, AAA mobile game asset, '
    'sharp focus, high detail, no text'
)

NEGATIVE = (
    'text, watermark, logo, label, words, cropped body, cut off head, cut off tail, out of frame, '
    'multiple fish, duplicate fish, second fish, fish school, repeated body, collage, grid, split image, comparison sheet, '
    'ghosting, motion blur, front view, top view, dead fish, cooked fish, fish on plate, hook, fishing line, human hands, '
    'aquarium scene, underwater scene, ocean background, reef, coral, rocks, bubbles, light rays, caustics, water surface, '
    'horizon, pedestal, stand, base, platform, floor, ground, table, reflection, cast shadow, drop shadow, gray background, '
    'white background, gradient background, rocks covering body, coral covering body, heavy shadow, flat 2d icon, simple geometric placeholder, '
    'lowpoly placeholder, plastic toy, blurry, low resolution, noisy, jpeg artifacts, extra fins, extra tail, extra eyes, '
    'deformed anatomy, broken silhouette, ugly artifacts'
)


def post_json(url: str, data: dict) -> dict:
    request = urllib.request.Request(
        url,
        data=json.dumps(data).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.loads(response.read().decode('utf-8'))


def get_json(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=30) as response:
        return json.loads(response.read().decode('utf-8'))


def workflow(args: argparse.Namespace, prompt: str, seed: int, prefix: str) -> dict:
    return {
        '1': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': args.model}},
        '2': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['1', 1], 'text': prompt}},
        '3': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['1', 1], 'text': NEGATIVE}},
        '4': {'class_type': 'EmptyLatentImage', 'inputs': {'width': args.width, 'height': args.height, 'batch_size': args.batch_size}},
        '5': {
            'class_type': 'KSampler',
            'inputs': {
                'model': ['1', 0],
                'positive': ['2', 0],
                'negative': ['3', 0],
                'latent_image': ['4', 0],
                'seed': seed,
                'steps': args.steps,
                'cfg': args.cfg,
                'sampler_name': args.sampler,
                'scheduler': args.scheduler,
                'denoise': 1.0,
            },
        },
        '6': {'class_type': 'VAEDecode', 'inputs': {'samples': ['5', 0], 'vae': ['1', 2]}},
        '7': {'class_type': 'SaveImage', 'inputs': {'images': ['6', 0], 'filename_prefix': prefix}},
    }


def wait_for(api: str, prompt_id: str, timeout_seconds: int) -> dict:
    deadline = time.time() + timeout_seconds
    while time.time() < deadline:
        history = get_json(f'{api}/history/{prompt_id}')
        if prompt_id in history:
            return history[prompt_id]
        time.sleep(2)
    raise TimeoutError(f'ComfyUI prompt timed out: {prompt_id}')


def make_contact_sheet(items: list[dict], output: Path) -> None:
    thumb_w, thumb_h = 240, 150
    label_h = 34
    columns = 4
    rows = (len(items) + columns - 1) // columns
    sheet = Image.new('RGB', (thumb_w * columns, rows * (thumb_h + label_h)), (18, 60, 72))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['image']).convert('RGBA')
        bg = Image.new('RGBA', image.size, (230, 250, 255, 255))
        bg.alpha_composite(image)
        bg.thumbnail((thumb_w - 16, thumb_h - 16), Image.Resampling.LANCZOS)
        x0 = (index % columns) * thumb_w
        y0 = (index // columns) * (thumb_h + label_h)
        x = x0 + (thumb_w - bg.width) // 2
        y = y0 + 8 + (thumb_h - bg.height) // 2
        sheet.paste(bg.convert('RGB'), (x, y))
        draw.text((x0 + 8, y0 + thumb_h + 4), f"{item['choice_id']} {item['species']} seed {item['seed']}", fill=(240, 248, 255))
    sheet.save(output, quality=92)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--api', default=DEFAULT_API)
    parser.add_argument('--model', default=DEFAULT_MODEL)
    parser.add_argument('--output', default=str(DEFAULT_OUTPUT))
    parser.add_argument('--width', type=int, default=1024)
    parser.add_argument('--height', type=int, default=640)
    parser.add_argument('--steps', type=int, default=26)
    parser.add_argument('--cfg', type=float, default=7.0)
    parser.add_argument('--sampler', default='dpmpp_2m')
    parser.add_argument('--scheduler', default='karras')
    parser.add_argument('--batch-size', type=int, default=2)
    parser.add_argument('--seeds-per-species', type=int, default=2)
    parser.add_argument('--seed-start', type=int, default=260519800)
    parser.add_argument('--timeout', type=int, default=900)
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/system_stats')

    records = []
    sheet_items = []
    choice_index = 1
    for species_index, (species_id, description) in enumerate(SPECIES):
        for pass_index in range(args.seeds_per_species):
            seed = args.seed_start + species_index * 100 + pass_index
            prompt = f'{description}, {STYLE}'
            prefix = f'fish_swim/new_species_10_candidates_v1/{species_id}_{pass_index + 1:02d}'
            payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(args, prompt, seed, prefix)}
            response = post_json(f'{args.api}/prompt', payload)
            prompt_id = response['prompt_id']
            print(f'[{species_index + 1}/{len(SPECIES)}:{pass_index + 1}/{args.seeds_per_species}] queued {species_id}: {prompt_id}', flush=True)
            result = wait_for(args.api, prompt_id, args.timeout)
            images = []
            for node in result.get('outputs', {}).values():
                for image in node.get('images', []):
                    source = OUTPUT_ROOT / image.get('subfolder', '') / image['filename']
                    target = output / source.name
                    Image.open(source).save(target)
                    choice_id = f'{choice_index:03d}'
                    item = {
                        'choice_id': choice_id,
                        'species': species_id,
                        'seed': seed,
                        'prompt': prompt,
                        'negative': NEGATIVE,
                        'image': str(target),
                    }
                    records.append(item)
                    sheet_items.append(item)
                    images.append(str(target))
                    choice_index += 1
            print(json.dumps({'species': species_id, 'seed': seed, 'images': images}, ensure_ascii=False), flush=True)

    manifest_path = output / 'new_fish_10_candidates_manifest.json'
    manifest_path.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet = output / 'new_fish_10_candidates_contact_sheet.jpg'
    make_contact_sheet(sheet_items, contact_sheet)
    print(json.dumps({'manifest': str(manifest_path), 'contact_sheet': str(contact_sheet), 'images': len(records)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
