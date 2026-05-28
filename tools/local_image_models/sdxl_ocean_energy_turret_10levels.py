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
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/turrets/ocean_energy_10levels_v1'

TIERS = [
    ('01_aqua_starter', 'level 1 compact beginner ocean energy fishing cannon, small single barrel, polished blue silver metal, tiny cyan glass lens, clean readable silhouette'),
    ('02_blue_steel_fins', 'level 2 reinforced blue steel fishing cannon, stronger armor shell, small side fins, brighter cyan energy lens, upgraded beginner arcade turret'),
    ('03_twin_rail_silver', 'level 3 silver blue twin rail energy fishing cannon, dual energy guide rails, wider glowing barrel, sleek premium arcade machine weapon'),
    ('04_golden_shell_heavy', 'level 4 gold reinforced ocean shell heavy fishing cannon, seashell armor curves, larger barrel, luxury blue crystal core, powerful mid tier turret'),
    ('05_crystal_core_gold', 'level 5 golden blue crystal core fishing cannon, premium paid tier look, central sapphire reactor, polished white gold armor, elegant strong silhouette'),
    ('06_abyss_plasma', 'level 6 deep sea blue purple plasma fishing cannon, abyss metal armor, neon violet cyan reactor, advanced high multiplier arcade turret'),
    ('07_trident_shark_fin', 'level 7 trident inspired shark fin ocean energy turret, sharp fins, triple prong silhouette, cyan crystal emitter, aggressive premium fishing cannon'),
    ('08_epic_heavy_core', 'level 8 epic gold blue heavy crystal core cannon, massive armored body, large luminous reactor ring, high power arcade fishing weapon'),
    ('09_dragon_scale_legend', 'level 9 legendary deep sea dragon scale energy cannon, dragon scale armor, gold navy metal, huge sapphire reactor, boss challenge weapon silhouette'),
    ('10_ocean_god_core', 'level 10 ultimate ocean god white platinum blue crystal super cannon, majestic sea god energy core, wing shaped armor, highest tier legendary arcade fishing turret'),
]

STYLE = (
    'single standalone futuristic ocean themed fishing cannon turret, exactly one turret, centered composition, entire cannon visible, '
    'three quarter front view, barrel aiming upward and slightly forward, premium Fishing Joy arcade game style, photorealistic 3D rendered game asset, '
    'polished metal, transparent glass lens, crystal energy core, neon cyan emissive glow, strong readable silhouette, high contrast, '
    'clean product render, floating in empty space, no environment, no floor, no stand, no pedestal, no base plate, no UI card, no frame, no text, '
    'perfectly plain solid flat chroma green background, uniform background color, sharp focus, high detail, commercial mobile game asset'
)

NEGATIVE = (
    'text, watermark, logo, label, words, numbers, multiple turrets, duplicate turret, two cannons, collage, grid, comparison sheet, split image, '
    'cropped, cut off, out of frame, human, character, handheld gun, rifle, pistol, real firearm, tank, vehicle, underwater scene, ocean background, '
    'reef, coral background, rocks, bubbles, light rays, caustics, floor, ground, table, pedestal, stand, platform, base plate, UI card, square frame, '
    'border, shadow on floor, reflection, busy background, gradient background, white background, gray background, black background, blurry, low resolution, '
    'noisy, jpeg artifacts, flat 2d icon, simple geometric placeholder, toy, cheap plastic, deformed, broken silhouette, ugly artifacts'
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
    thumb = 180
    label_h = 44
    columns = 8
    rows = (len(items) + columns - 1) // columns
    sheet = Image.new('RGB', (columns * thumb, rows * (thumb + label_h)), (14, 40, 50))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['image']).convert('RGB')
        image.thumbnail((thumb - 12, thumb - 12), Image.Resampling.LANCZOS)
        x0 = index % columns * thumb
        y0 = index // columns * (thumb + label_h)
        sheet.paste(image, (x0 + (thumb - image.width) // 2, y0 + 6 + (thumb - image.height) // 2))
        draw.text((x0 + 8, y0 + thumb + 4), f"{item['choice_id']} L{item['level']:02d} {item['tier']}\nseed {item['seed']}", fill=(235, 248, 255))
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
    parser.add_argument('--candidates-per-level', type=int, default=8)
    parser.add_argument('--seed-start', type=int, default=260522100)
    parser.add_argument('--timeout', type=int, default=900)
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/system_stats')

    records = []
    choice_index = 1
    passes_per_level = max(1, (args.candidates_per_level + args.batch_size - 1) // args.batch_size)
    for tier_index, (tier_id, description) in enumerate(TIERS):
        level = tier_index + 1
        for pass_index in range(passes_per_level):
            seed = args.seed_start + tier_index * 100 + pass_index
            prompt = f'{description}, {STYLE}'
            prefix = f'turrets/ocean_energy_10levels_v1/{tier_id}_{pass_index + 1:02d}'
            payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(args, prompt, seed, prefix)}
            response = post_json(f'{args.api}/prompt', payload)
            prompt_id = response['prompt_id']
            print(f'[{level}/10:{pass_index + 1}/{passes_per_level}] queued {tier_id}: {prompt_id}', flush=True)
            result = wait_for(args.api, prompt_id, args.timeout)
            for node in result.get('outputs', {}).values():
                for image in node.get('images', []):
                    if len([record for record in records if record['level'] == level]) >= args.candidates_per_level:
                        continue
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

    manifest_path = output / 'ocean_energy_turret_candidates_manifest.json'
    manifest_path.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet = output / 'ocean_energy_turret_candidates_contact_sheet.jpg'
    make_contact_sheet(records, contact_sheet)
    print(json.dumps({'manifest': str(manifest_path), 'contact_sheet': str(contact_sheet), 'images': len(records)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
