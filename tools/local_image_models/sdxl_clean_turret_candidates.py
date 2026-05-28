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
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/turrets/sdxl_clean_bg_turrets_v1'

TIERS = [
    ('aqua_lens', 'level 1 compact aqua energy fishing cannon, polished silver blue metal, small cyan glass lens, clean readable beginner turret'),
    ('coral_plasma', 'level 2 coral plasma fishing cannon, polished coral orange and cyan metal, wider energy barrel, upgraded arcade turret'),
    ('abyss_shark', 'level 3 abyss shark themed fishing cannon, dark navy armor, cyan crystal core, sharp premium silhouette'),
    ('golden_orbit', 'level 4 golden orbital fishing cannon, luxury gold white metal, circular stabilizer ring, powerful sci fi cannon'),
    ('mythic_core', 'level 5 mythic plasma fishing cannon, gold black armor, large blue crystal reactor, ultimate arcade weapon'),
]

STYLE = (
    'single standalone futuristic ocean themed fishing cannon turret, exactly one turret, centered composition, entire cannon visible, '
    'three quarter front view, barrel aiming upward, premium Fishing Joy arcade game style, photorealistic 3D rendered game asset, '
    'polished metal, transparent glass lens, crystal energy core, neon cyan emissive glow, strong readable silhouette, high contrast, '
    'clean product render, no environment, no floor, no stand, no pedestal, no UI card, no frame, no text, '
    'perfectly plain solid flat chroma green background, uniform background color, sharp focus, high detail'
)

NEGATIVE = (
    'text, watermark, logo, label, words, multiple turrets, duplicate turret, two cannons, collage, grid, comparison sheet, split image, '
    'cropped, cut off, out of frame, underwater scene, ocean background, reef, coral background, rocks, bubbles, light rays, caustics, '
    'floor, ground, table, pedestal, stand, platform, base plate, UI card, square frame, border, shadow on floor, reflection, '
    'busy background, gradient background, white background, gray background, black background, blurry, low resolution, noisy, jpeg artifacts, '
    'flat 2d icon, simple geometric placeholder, toy, plastic, deformed, broken silhouette, ugly artifacts'
)


def get_json(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=30) as response:
        return json.loads(response.read().decode('utf-8'))


def post_json(url: str, data: dict) -> dict:
    request = urllib.request.Request(
        url,
        data=json.dumps(data).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.loads(response.read().decode('utf-8'))


def workflow(args, prompt: str, seed: int, prefix: str) -> dict:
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
    raise TimeoutError(prompt_id)


def make_contact_sheet(items: list[dict], output: Path) -> None:
    thumb = 190
    label_h = 42
    columns = 5
    rows = (len(items) + columns - 1) // columns
    sheet = Image.new('RGB', (columns * thumb, rows * (thumb + label_h)), (16, 46, 54))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['image']).convert('RGB')
        image.thumbnail((thumb - 12, thumb - 12), Image.Resampling.LANCZOS)
        x0 = index % columns * thumb
        y0 = index // columns * (thumb + label_h)
        sheet.paste(image, (x0 + (thumb - image.width) // 2, y0 + 6 + (thumb - image.height) // 2))
        draw.text((x0 + 8, y0 + thumb + 4), f"{item['choice_id']} L{item['level']} {item['tier']}\nseed {item['seed']}", fill=(235, 248, 255))
    sheet.save(output, quality=92)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--api', default=DEFAULT_API)
    parser.add_argument('--model', default=DEFAULT_MODEL)
    parser.add_argument('--output', default=str(DEFAULT_OUTPUT))
    parser.add_argument('--width', type=int, default=768)
    parser.add_argument('--height', type=int, default=768)
    parser.add_argument('--steps', type=int, default=28)
    parser.add_argument('--cfg', type=float, default=7.2)
    parser.add_argument('--sampler', default='dpmpp_2m')
    parser.add_argument('--scheduler', default='karras')
    parser.add_argument('--batch-size', type=int, default=2)
    parser.add_argument('--seeds-per-tier', type=int, default=3)
    parser.add_argument('--seed-start', type=int, default=260520900)
    parser.add_argument('--timeout', type=int, default=900)
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/system_stats')

    records = []
    choice_index = 1
    for tier_index, (tier_id, description) in enumerate(TIERS):
        level = tier_index + 1
        for pass_index in range(args.seeds_per_tier):
            seed = args.seed_start + tier_index * 100 + pass_index
            prompt = f'{description}, {STYLE}'
            prefix = f'turrets/sdxl_clean_bg_turrets_v1/{tier_id}_{pass_index + 1:02d}'
            payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(args, prompt, seed, prefix)}
            response = post_json(f'{args.api}/prompt', payload)
            prompt_id = response['prompt_id']
            print(f'[{level}/5:{pass_index + 1}/{args.seeds_per_tier}] queued {tier_id}: {prompt_id}', flush=True)
            result = wait_for(args.api, prompt_id, args.timeout)
            for node in result.get('outputs', {}).values():
                for image in node.get('images', []):
                    source = OUTPUT_ROOT / image.get('subfolder', '') / image['filename']
                    target = output / source.name
                    Image.open(source).save(target)
                    records.append({
                        'choice_id': f'{choice_index:03d}',
                        'level': level,
                        'tier': tier_id,
                        'seed': seed,
                        'prompt': prompt,
                        'negative': NEGATIVE,
                        'image': str(target),
                    })
                    choice_index += 1

    manifest_path = output / 'clean_turret_candidates_manifest.json'
    manifest_path.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet = output / 'clean_turret_candidates_contact_sheet.jpg'
    make_contact_sheet(records, contact_sheet)
    print(json.dumps({'manifest': str(manifest_path), 'contact_sheet': str(contact_sheet), 'images': len(records)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
