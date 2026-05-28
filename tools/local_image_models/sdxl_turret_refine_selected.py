import argparse
import json
import shutil
import time
import urllib.request
import uuid
from pathlib import Path

from PIL import Image, ImageDraw

PROJECT_ROOT = Path('G:/it/small_produce/capture_fish')
COMFYUI_ROOT = Path('G:/study/ai/software/ComfyUI-WAN2.1/ComfyUI')
COMFYUI_INPUT = COMFYUI_ROOT / 'input'
OUTPUT_ROOT = COMFYUI_ROOT / 'output'
DEFAULT_API = 'http://127.0.0.1:8188'
DEFAULT_MODEL = 'sd_xl_base_1.0.safetensors'
DEFAULT_SOURCE = PROJECT_ROOT / 'results/generated_assets/turrets/sdxl_buyudaren_100_v1/sdxl_turret_manifest.json'
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/turrets/sdxl_buyudaren_selected_10_refined_v1'

STYLE_REFINEMENT = (
    'same cannon turret design as the reference image, refined premium Fishing Joy arcade game style, buyudaren style, '
    'single standalone high tier fishing cannon turret asset, three quarter front view, barrel aiming upward, centered composition, '
    'stronger 3D volume, hard surface sci fi modeling, deep bevels, thick readable mechanical silhouette, powerful upgraded weapon, '
    'polished gold and silver metal, glossy enamel panels, transparent glass lens, bright cyan crystal energy core, neon blue emissive glow, '
    'layered armor plates, high technology feeling, luxury upgradeable arcade weapon, AAA mobile game asset, studio product render, '
    'sharp focus, high detail, clean plain dark cyan background, no text'
)

NEGATIVE = (
    'text, watermark, logo, label, words, user interface, buttons, numbers, cropped turret, cut off barrel, out of frame, '
    'multiple turrets, duplicate cannon, second cannon, collage, grid, split image, comparison sheet, human, character, fish body only, boat, ship, '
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


def workflow(args: argparse.Namespace, prompt: str, input_image: str, seed: int, prefix: str) -> dict:
    return {
        '1': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': args.model}},
        '2': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['1', 1], 'text': prompt}},
        '3': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['1', 1], 'text': NEGATIVE}},
        '4': {'class_type': 'LoadImage', 'inputs': {'image': input_image}},
        '5': {'class_type': 'VAEEncode', 'inputs': {'pixels': ['4', 0], 'vae': ['1', 2]}},
        '6': {
            'class_type': 'KSampler',
            'inputs': {
                'model': ['1', 0],
                'positive': ['2', 0],
                'negative': ['3', 0],
                'latent_image': ['5', 0],
                'seed': seed,
                'steps': args.steps,
                'cfg': args.cfg,
                'sampler_name': args.sampler,
                'scheduler': args.scheduler,
                'denoise': args.denoise,
            },
        },
        '7': {'class_type': 'VAEDecode', 'inputs': {'samples': ['6', 0], 'vae': ['1', 2]}},
        '8': {'class_type': 'SaveImage', 'inputs': {'images': ['7', 0], 'filename_prefix': prefix}},
    }


def wait_for(api: str, prompt_id: str, timeout_seconds: int) -> dict:
    deadline = time.time() + timeout_seconds
    while time.time() < deadline:
        history = get_json(f'{api}/history/{prompt_id}')
        if prompt_id in history:
            return history[prompt_id]
        time.sleep(2)
    raise TimeoutError(f'ComfyUI prompt timed out: {prompt_id}')


def copy_to_comfy_input(source: Path, selected_index: int) -> str:
    folder = COMFYUI_INPUT / 'turret_refine_selected'
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / f'selected_{selected_index:03d}{source.suffix.lower()}'
    shutil.copy2(source, target)
    return f'turret_refine_selected/{target.name}'


def make_contact_sheet(items: list[dict], output: Path) -> None:
    thumb_w, thumb_h = 260, 260
    label_h = 34
    columns = 5
    rows = (len(items) + columns - 1) // columns
    sheet = Image.new('RGB', (thumb_w * columns, rows * (thumb_h + label_h)), (16, 40, 54))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['refined_image']).convert('RGB')
        image.thumbnail((thumb_w - 16, thumb_h - 16), Image.Resampling.LANCZOS)
        x0 = (index % columns) * thumb_w
        y0 = (index // columns) * (thumb_h + label_h)
        x = x0 + (thumb_w - image.width) // 2
        y = y0 + 8 + (thumb_h - image.height) // 2
        sheet.paste(image, (x, y))
        draw.text((x0 + 8, y0 + thumb_h + 5), f"source {item['source_index']:03d} seed {item['seed']}", fill=(240, 248, 255))
    sheet.save(output, quality=92)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--api', default=DEFAULT_API)
    parser.add_argument('--model', default=DEFAULT_MODEL)
    parser.add_argument('--source-manifest', default=str(DEFAULT_SOURCE))
    parser.add_argument('--selected', default='29,33,42,44,56,66,68,73,78,83')
    parser.add_argument('--output', default=str(DEFAULT_OUTPUT))
    parser.add_argument('--steps', type=int, default=30)
    parser.add_argument('--cfg', type=float, default=7.5)
    parser.add_argument('--denoise', type=float, default=0.38)
    parser.add_argument('--sampler', default='dpmpp_2m')
    parser.add_argument('--scheduler', default='karras')
    parser.add_argument('--seed-start', type=int, default=260528000)
    parser.add_argument('--timeout', type=int, default=900)
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/system_stats')

    manifest = json.loads(Path(args.source_manifest).read_text(encoding='utf-8'))
    by_index = {item['index']: item for item in manifest}
    selected = [int(part.strip()) for part in args.selected.split(',') if part.strip()]

    refined = []
    for order, source_index in enumerate(selected, start=1):
        source_item = by_index[source_index]
        source_path = Path(source_item['image'])
        input_image = copy_to_comfy_input(source_path, source_index)
        seed = args.seed_start + order - 1
        prompt = f"{source_item['prompt']}, {STYLE_REFINEMENT}"
        prefix = f'turrets/sdxl_buyudaren_selected_10_refined_v1/refined_{order:02d}_src_{source_index:03d}'
        payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(args, prompt, input_image, seed, prefix)}
        response = post_json(f'{args.api}/prompt', payload)
        prompt_id = response['prompt_id']
        print(f'[{order}/{len(selected)}] refining source {source_index}: {prompt_id}', flush=True)
        item = wait_for(args.api, prompt_id, args.timeout)

        images = []
        for node in item.get('outputs', {}).values():
            for image in node.get('images', []):
                source = OUTPUT_ROOT / image.get('subfolder', '') / image['filename']
                target = output / source.name
                Image.open(source).save(target)
                images.append(str(target))
        images.sort()
        refined_image = images[0]
        refined.append({
            'order': order,
            'source_index': source_index,
            'source_image': str(source_path),
            'seed': seed,
            'prompt': prompt,
            'negative': NEGATIVE,
            'refined_image': refined_image,
        })

    manifest_path = output / 'sdxl_turret_refined_manifest.json'
    manifest_path.write_text(json.dumps(refined, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet = output / 'sdxl_turret_refined_contact_sheet.jpg'
    make_contact_sheet(refined, contact_sheet)
    print(json.dumps({
        'manifest': str(manifest_path),
        'contact_sheet': str(contact_sheet),
        'images': len(refined),
    }, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
