import argparse
import json
import random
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
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/turrets/sdxl_buyudaren_100_v1'

DESIGN_VARIANTS = [
    'golden dragon head fishing cannon turret with glowing blue energy barrel',
    'sleek shark shaped ocean cannon turret with chrome armor and cyan crystal core',
    'royal arcade fishing cannon with gold trim, sapphire lens, and heavy sci fi barrel',
    'premium whale themed naval energy cannon turret with rounded polished metal body',
    'futuristic crab claw twin barrel fishing turret with neon blue power chamber',
    'deep sea mecha cannon turret with shell armor, glass lens, and turbine rings',
    'luxury pearl and brass arcade cannon turret with layered mechanical fins',
    'high tier laser fishing cannon with rotating ring muzzle and glowing reactor',
    'ornate sea dragon cannon turret with emerald gems and polished alloy plates',
    'compact sci fi harpoon energy cannon turret with powerful thick base',
    'boss level golden fish hunting turret with crystalline barrel and premium trim',
    'advanced cyber ocean cannon turret with blue holographic fins and silver chassis',
]

STYLE = (
    'Fishing Joy arcade game style, buyudaren style, premium arcade fishing game cannon, '
    'single standalone cannon turret asset, centered composition, three quarter front view, barrel aiming upward, '
    'large readable silhouette, strong 3D depth, photorealistic 3D rendered game asset, polished metal, glossy enamel, '
    'glass lens, crystal energy core, neon cyan glow, gold and silver mechanical details, futuristic ocean themed design, '
    'high technology feeling, luxury upgradeable weapon, AAA mobile game asset, studio product render, sharp focus, high detail, no text'
)

NEGATIVE = (
    'text, watermark, logo, label, words, user interface, buttons, numbers, cropped turret, cut off barrel, out of frame, '
    'multiple turrets, duplicate cannon, collage, grid, split image, comparison sheet, human, character, fish body only, boat, ship, '
    'flat 2d icon, simple geometric placeholder, lowpoly placeholder, plastic toy, toy gun, plain cylinder, ugly artifacts, blurry, '
    'low resolution, noisy, jpeg artifacts, deformed barrel, broken perspective, extra barrel chaos, melted metal, bad symmetry, '
    'pedestal covering body, floor, table, ground, heavy cast shadow, scene background, aquarium, underwater scene, reef, coral, rocks, bubbles'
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
    thumb_w, thumb_h = 220, 220
    label_h = 34
    columns = 10
    rows = (len(items) + columns - 1) // columns
    sheet = Image.new('RGB', (thumb_w * columns, rows * (thumb_h + label_h)), (18, 42, 56))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['image']).convert('RGB')
        image.thumbnail((thumb_w - 14, thumb_h - 14), Image.Resampling.LANCZOS)
        x0 = (index % columns) * thumb_w
        y0 = (index // columns) * (thumb_h + label_h)
        x = x0 + (thumb_w - image.width) // 2
        y = y0 + 7 + (thumb_h - image.height) // 2
        sheet.paste(image, (x, y))
        draw.text((x0 + 8, y0 + thumb_h + 5), f"{item['index']:03d} seed {item['seed']}", fill=(240, 248, 255))
    sheet.save(output, quality=92)


def build_prompt(index: int) -> str:
    variant = DESIGN_VARIANTS[index % len(DESIGN_VARIANTS)]
    return f'{variant}, {STYLE}'


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--api', default=DEFAULT_API)
    parser.add_argument('--model', default=DEFAULT_MODEL)
    parser.add_argument('--output', default=str(DEFAULT_OUTPUT))
    parser.add_argument('--width', type=int, default=768)
    parser.add_argument('--height', type=int, default=768)
    parser.add_argument('--steps', type=int, default=24)
    parser.add_argument('--cfg', type=float, default=7.0)
    parser.add_argument('--sampler', default='dpmpp_2m')
    parser.add_argument('--scheduler', default='karras')
    parser.add_argument('--batch-size', type=int, default=4)
    parser.add_argument('--seed-start', type=int, default=260527000)
    parser.add_argument('--count', type=int, default=100)
    parser.add_argument('--timeout', type=int, default=900)
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/system_stats')

    manifest = []
    generated = 0
    job_index = 0
    while generated < args.count:
        current_batch = min(args.batch_size, args.count - generated)
        seed = args.seed_start + generated
        prompt = build_prompt(generated)
        prefix = f'turrets/sdxl_buyudaren_100_v1/turret_{generated + 1:03d}'
        batch_args = argparse.Namespace(**vars(args))
        batch_args.batch_size = current_batch
        payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(batch_args, prompt, seed, prefix)}
        response = post_json(f'{args.api}/prompt', payload)
        prompt_id = response['prompt_id']
        print(f'[{generated + 1}-{generated + current_batch}/{args.count}] queued {prompt_id}', flush=True)
        item = wait_for(args.api, prompt_id, args.timeout)

        images = []
        for node in item.get('outputs', {}).values():
            for image in node.get('images', []):
                source = OUTPUT_ROOT / image.get('subfolder', '') / image['filename']
                target = output / source.name
                Image.open(source).save(target)
                images.append(str(target))
        images.sort()

        for image in images:
            generated += 1
            manifest.append({
                'index': generated,
                'seed': seed,
                'prompt': prompt,
                'negative': NEGATIVE,
                'image': image,
            })
            if generated >= args.count:
                break
        job_index += 1

    manifest_path = output / 'sdxl_turret_manifest.json'
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding='utf-8')
    make_contact_sheet(manifest, output / 'sdxl_turret_contact_sheet.jpg')
    print(json.dumps({
        'manifest': str(manifest_path),
        'contact_sheet': str(output / 'sdxl_turret_contact_sheet.jpg'),
        'images': len(manifest),
    }, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
