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
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/turrets/ocean_energy_10levels_v1/l7_rerun_candidates'

PROMPTS = [
    'level 7 premium trident ocean energy fishing cannon, one single horizontal arcade turret, integrated three-prong trident side fins, cyan sapphire muzzle, gold navy armor, no base',
    'level 7 shark fin trident plasma fishing cannon, one standalone high multiplier arcade turret, sleek horizontal barrel, gold blue metal, cyan crystal reactor, no base',
    'level 7 advanced sea trident fishing cannon module, one clean cannon body, wing fins fused into barrel housing, luminous cyan core, premium mobile arcade weapon, no base',
    'level 7 royal ocean spear energy fishing cannon, one compact heavy turret, trident fins integrated on both sides, polished gold blue steel, bright cyan muzzle lens, no base',
]

STYLE = (
    'single object sprite, exactly one cannon turret, no second object, no variations, no set, centered, full object visible, '
    'floating in empty space, three quarter front view, barrel aiming slightly upward and forward, premium Fishing Joy arcade game style, '
    'photorealistic 3D rendered mobile game asset, polished metal, glass lens, crystal energy core, cyan glow, strong readable silhouette, high contrast, '
    'commercial arcade fishing weapon, plain uniform solid chroma green background only, no floor, no shadow, no pedestal, no stand, no legs, no platform, no card, no frame, no text'
)

NEGATIVE = (
    'text, watermark, logo, label, words, numbers, multiple, duplicate, set of objects, variations, collage, grid, comparison sheet, split image, two cannons, many cannons, '
    'cropped, cut off, out of frame, arcade cabinet, vending machine, computer, robot, humanoid, character, animal, fish, shark body, bird, vehicle, submarine, spaceship, tank, handheld gun, rifle, pistol, real firearm, '
    'environment, underwater scene, ocean background, reef, coral, rocks, bubbles, light rays, caustics, floor, ground, table, pedestal, stand, tripod, legs, support, base, base plate, platform, display mount, '
    'UI card, square frame, border, shadow, reflection, busy background, gradient background, white background, gray background, black background, purple background, pink background, window, landscape, garden, '
    'flat 2d icon, simple geometric placeholder, lowpoly, toy, cheap plastic, blurry, low resolution, noisy, jpeg artifacts, deformed, broken silhouette, ugly artifacts'
)


def get_json(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=30) as response:
        return json.loads(response.read().decode('utf-8'))


def post_json(url: str, data: dict) -> dict:
    request = urllib.request.Request(url, data=json.dumps(data).encode('utf-8'), headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.loads(response.read().decode('utf-8'))


def workflow(args, prompt: str, seed: int, prefix: str) -> dict:
    return {
        '1': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': args.model}},
        '2': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['1', 1], 'text': prompt}},
        '3': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['1', 1], 'text': NEGATIVE}},
        '4': {'class_type': 'EmptyLatentImage', 'inputs': {'width': args.width, 'height': args.height, 'batch_size': args.batch_size}},
        '5': {'class_type': 'KSampler', 'inputs': {'model': ['1', 0], 'positive': ['2', 0], 'negative': ['3', 0], 'latent_image': ['4', 0], 'seed': seed, 'steps': args.steps, 'cfg': args.cfg, 'sampler_name': args.sampler, 'scheduler': args.scheduler, 'denoise': 1.0}},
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
    thumb = 260
    label_h = 44
    columns = 4
    rows = (len(items) + columns - 1) // columns
    sheet = Image.new('RGB', (columns * thumb, rows * (thumb + label_h)), (14, 40, 50))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['image']).convert('RGB')
        image.thumbnail((thumb - 12, thumb - 12), Image.Resampling.LANCZOS)
        x0 = index % columns * thumb
        y0 = index // columns * (thumb + label_h)
        sheet.paste(image, (x0 + (thumb - image.width) // 2, y0 + 6 + (thumb - image.height) // 2))
        draw.text((x0 + 8, y0 + thumb + 4), f"{item['choice_id']} {item['prompt_variant']} seed {item['seed']}", fill=(235, 248, 255))
    sheet.save(output, quality=94)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--api', default=DEFAULT_API)
    parser.add_argument('--model', default=DEFAULT_MODEL)
    parser.add_argument('--output', default=str(DEFAULT_OUTPUT))
    parser.add_argument('--width', type=int, default=832)
    parser.add_argument('--height', type=int, default=640)
    parser.add_argument('--steps', type=int, default=32)
    parser.add_argument('--cfg', type=float, default=8.2)
    parser.add_argument('--sampler', default='dpmpp_2m')
    parser.add_argument('--scheduler', default='karras')
    parser.add_argument('--batch-size', type=int, default=2)
    parser.add_argument('--candidates-per-prompt', type=int, default=4)
    parser.add_argument('--seed-start', type=int, default=260525700)
    parser.add_argument('--timeout', type=int, default=900)
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/system_stats')

    records = []
    choice_index = 1
    passes_per_prompt = max(1, (args.candidates_per_prompt + args.batch_size - 1) // args.batch_size)
    for prompt_index, description in enumerate(PROMPTS):
        for pass_index in range(passes_per_prompt):
            seed = args.seed_start + prompt_index * 100 + pass_index
            prompt = f'{description}, {STYLE}'
            prefix = f'turrets/ocean_energy_10levels_v1/l7_rerun_candidates/l7_variant_{prompt_index + 1:02d}_{pass_index + 1:02d}'
            payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(args, prompt, seed, prefix)}
            response = post_json(f'{args.api}/prompt', payload)
            prompt_id = response['prompt_id']
            print(f'[variant {prompt_index + 1}: {pass_index + 1}/{passes_per_prompt}] queued: {prompt_id}', flush=True)
            result = wait_for(args.api, prompt_id, args.timeout)
            variant_count = len([record for record in records if record['prompt_variant'] == prompt_index + 1])
            for node in result.get('outputs', {}).values():
                for image in node.get('images', []):
                    if variant_count >= args.candidates_per_prompt:
                        continue
                    source = OUTPUT_ROOT / image.get('subfolder', '') / image['filename']
                    target = output / source.name
                    Image.open(source).save(target)
                    records.append({'choice_id': f'L7R{choice_index:03d}', 'level': 7, 'prompt_variant': prompt_index + 1, 'seed': seed, 'prompt': prompt, 'negative': NEGATIVE, 'image': str(target)})
                    choice_index += 1
                    variant_count += 1

    manifest_path = output / 'l7_rerun_candidates_manifest.json'
    manifest_path.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet = output / 'l7_rerun_candidates_contact_sheet.jpg'
    make_contact_sheet(records, contact_sheet)
    print(json.dumps({'manifest': str(manifest_path), 'contact_sheet': str(contact_sheet), 'images': len(records)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
