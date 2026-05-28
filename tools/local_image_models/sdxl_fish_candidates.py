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
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/fish_swim/sdxl_commercial_10_v1'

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
    'slightly curved dynamic swimming pose, tail gently bent, fins extended, entire fish visible, centered composition, '
    'floating in empty space, isolated cutout on perfectly plain solid pale cyan background, no floor, no ground, no horizon line, '
    'no cast shadow, no reflection, no water surface, no aquarium scene, unified premium arcade fishing game style, '
    'photorealistic 3D rendered creature, glossy wet scales, realistic subsurface scattering, '
    'cinematic underwater blue rim lighting, crisp readable silhouette, consistent camera angle, '
    'AAA mobile game asset, sharp focus, high detail, no text'
)

NEGATIVE = (
    'text, watermark, logo, label, words, cropped body, cut off head, cut off tail, out of frame, '
    'multiple fish, duplicate fish, fish school, collage, grid, split image, comparison sheet, ghosting, motion blur, '
    'front view, top view, dead fish, cooked fish, fish on plate, hook, fishing line, human hands, aquarium scene, '
    'pedestal, stand, base, platform, floor, ground, table, water surface, horizon, reflection, cast shadow, drop shadow, '
    'gray background, white background, gradient background, rocks covering body, coral covering body, heavy shadow, '
    'flat 2d icon, simple geometric placeholder, lowpoly placeholder, plastic toy, blurry, low resolution, noisy, '
    'jpeg artifacts, extra fins, extra tail, extra eyes, deformed anatomy, broken silhouette, ugly artifacts'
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
    thumb_w, thumb_h = 260, 170
    label_h = 34
    columns = 4
    rows = (len(items) + columns - 1) // columns
    sheet = Image.new('RGB', (thumb_w * columns, rows * (thumb_h + label_h)), (22, 74, 88))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['image']).convert('RGB')
        image.thumbnail((thumb_w - 16, thumb_h - 16), Image.Resampling.LANCZOS)
        x0 = (index % columns) * thumb_w
        y0 = (index // columns) * (thumb_h + label_h)
        x = x0 + (thumb_w - image.width) // 2
        y = y0 + 8 + (thumb_h - image.height) // 2
        sheet.paste(image, (x, y))
        draw.text((x0 + 8, y0 + thumb_h + 4), f"{item['id']} seed {item['seed']}", fill=(240, 248, 255))
    sheet.save(output, quality=92)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--api', default=DEFAULT_API)
    parser.add_argument('--model', default=DEFAULT_MODEL)
    parser.add_argument('--output', default=str(DEFAULT_OUTPUT))
    parser.add_argument('--width', type=int, default=1024)
    parser.add_argument('--height', type=int, default=640)
    parser.add_argument('--steps', type=int, default=28)
    parser.add_argument('--cfg', type=float, default=7.0)
    parser.add_argument('--sampler', default='dpmpp_2m')
    parser.add_argument('--scheduler', default='karras')
    parser.add_argument('--batch-size', type=int, default=2)
    parser.add_argument('--seed-start', type=int, default=260526500)
    parser.add_argument('--timeout', type=int, default=900)
    parser.add_argument('--count', type=int, default=10)
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    manifest = []

    get_json(f'{args.api}/system_stats')
    for index, (fish_id, description) in enumerate(SPECIES[:args.count], start=1):
        seed = args.seed_start + index - 1
        prompt = f'{description}, {STYLE}'
        prefix = f'fish_swim/sdxl_commercial_10_v1/{index:02d}_{fish_id}'
        payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(args, prompt, seed, prefix)}
        response = post_json(f'{args.api}/prompt', payload)
        prompt_id = response['prompt_id']
        print(f'[{index}/{args.count}] queued {fish_id}: {prompt_id}', flush=True)
        item = wait_for(args.api, prompt_id, args.timeout)
        images = []
        for node in item.get('outputs', {}).values():
            for image in node.get('images', []):
                source = OUTPUT_ROOT / image.get('subfolder', '') / image['filename']
                target = output / source.name
                Image.open(source).save(target)
                images.append(str(target))
        manifest.append({
            'id': fish_id,
            'description': description,
            'seed': seed,
            'prompt': prompt,
            'negative': NEGATIVE,
            'images': images,
        })

    manifest_path = output / 'sdxl_fish_manifest.json'
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding='utf-8')
    sheet_items = []
    for item in manifest:
        for image in item['images']:
            sheet_items.append({'id': item['id'], 'seed': item['seed'], 'image': image})
    make_contact_sheet(sheet_items, output / 'sdxl_fish_contact_sheet.jpg')
    print(json.dumps({'manifest': str(manifest_path), 'contact_sheet': str(output / 'sdxl_fish_contact_sheet.jpg'), 'images': len(sheet_items)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
