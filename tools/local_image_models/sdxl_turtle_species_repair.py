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
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/fish_swim/turtle_species_40_candidates_v1/strict_repair_candidates'

SPECIES = [
    ('flatback_turtle', '平背龟', 'flatback sea turtle, broad flat olive shell, cream belly edge, wide gentle flippers, readable heavy silhouette'),
    ('yellow_bellied_slider', '黄腹滑龟', 'yellow bellied slider turtle, yellow striped face and belly, dark green shell, friendly freshwater turtle'),
    ('painted_turtle', '锦龟', 'painted turtle, black olive shell with red yellow rim markings, striped head, colorful freshwater turtle'),
    ('spiny_softshell_turtle', '刺鳖', 'spiny softshell turtle, flat sandy shell with tiny dark spots, flexible rim, long nose, fast swimming turtle'),
    ('golden_coin_turtle', '金钱龟', 'golden coin turtle, golden brown three-keeled shell, yellow head stripes, high value treasure turtle'),
    ('big_headed_turtle', '大头龟', 'big headed turtle, oversized armored head, long tail, rugged brown shell, rare mountain stream turtle'),
    ('indian_roofed_turtle', '印度棱背龟', 'Indian roofed turtle, high roof-like shell ridge, green brown shell, red orange head accents'),
    ('pancake_tortoise', '薄饼陆龟', 'pancake tortoise, very flat flexible tan shell, slim body, unusual low profile turtle'),
]

STYLE = (
    'one single turtle only, exactly one complete turtle, full body side view, facing right, centered composition, entire turtle visible, '
    'head, shell, legs or flippers, and tail visible, clean commercial mobile game sprite, floating in empty space, '
    'perfectly plain solid pale cyan background only, direct-use transparent RGBA sprite style, no environment, no water, no plants, no rocks, '
    'studio product render, unified premium arcade fishing game style, photorealistic 3D rendered creature, glossy wet shell, detailed shell scutes, '
    'opaque readable body, strong clean silhouette, studio blue rim lighting, high contrast, sharp focus, high detail, no text'
)

NEGATIVE = (
    'text, watermark, logo, labels, words, numbers, taxonomy plate, biology diagram, anatomy diagram, reference sheet, scientific illustration, '
    'multiple views, top view, front view, bottom view, shell-only, empty shell, many shells, turtle group, multiple turtles, duplicate turtle, second turtle, collage, grid, split image, comparison sheet, '
    'cropped body, cut off head, cut off shell, cut off legs, cut off flippers, out of frame, background scene, underwater scene, aquarium scene, ocean background, river background, pond background, grass, plants, rocks, coral, reef, bubbles, water surface, floor, ground, table, pedestal, stand, shadow, reflection, '
    'human, humanoid, statue, toy, lowpoly, flat 2d icon, simple geometric placeholder, sketch, line art, wireframe, monochrome drawing, blurry, noisy, jpeg artifacts, extra head, extra legs, extra shell, deformed anatomy, broken shell, ugly artifacts'
)


def post_json(url: str, data: dict) -> dict:
    request = urllib.request.Request(url, data=json.dumps(data).encode('utf-8'), headers={'Content-Type': 'application/json'})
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
    thumb_w, thumb_h, label_h = 280, 176, 42
    columns = 4
    rows = (len(items) + columns - 1) // columns
    sheet = Image.new('RGB', (columns * thumb_w, rows * (thumb_h + label_h)), (16, 50, 60))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['image']).convert('RGBA')
        bg = Image.new('RGBA', image.size, (226, 248, 252, 255))
        bg.alpha_composite(image)
        bg.thumbnail((thumb_w - 16, thumb_h - 16), Image.Resampling.LANCZOS)
        x0 = index % columns * thumb_w
        y0 = index // columns * (thumb_h + label_h)
        sheet.paste(bg.convert('RGB'), (x0 + (thumb_w - bg.width) // 2, y0 + 8 + (thumb_h - bg.height) // 2))
        draw.text((x0 + 8, y0 + thumb_h + 3), f"{item['choice_id']} {item['species'][:22]}", fill=(238, 250, 255))
        draw.text((x0 + 8, y0 + thumb_h + 22), f"{item['zh_name']} seed {item['seed']}", fill=(184, 224, 234))
    sheet.save(output, quality=94)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--api', default=DEFAULT_API)
    parser.add_argument('--model', default=DEFAULT_MODEL)
    parser.add_argument('--output', default=str(DEFAULT_OUTPUT))
    parser.add_argument('--width', type=int, default=1024)
    parser.add_argument('--height', type=int, default=640)
    parser.add_argument('--steps', type=int, default=30)
    parser.add_argument('--cfg', type=float, default=7.6)
    parser.add_argument('--sampler', default='dpmpp_2m')
    parser.add_argument('--scheduler', default='karras')
    parser.add_argument('--batch-size', type=int, default=2)
    parser.add_argument('--passes-per-species', type=int, default=2)
    parser.add_argument('--seed-start', type=int, default=260531200)
    parser.add_argument('--timeout', type=int, default=900)
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/system_stats')

    records = []
    choice_index = 1
    for species_index, (species_id, zh_name, description) in enumerate(SPECIES):
        for pass_index in range(args.passes_per_species):
            seed = args.seed_start + species_index * 100 + pass_index
            prompt = f'{description}, {STYLE}'
            prefix = f'fish_swim/turtle_species_40_candidates_v1/strict_repair_candidates/{species_id}_{pass_index + 1:02d}'
            payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(args, prompt, seed, prefix)}
            response = post_json(f'{args.api}/prompt', payload)
            prompt_id = response['prompt_id']
            print(f'[{species_index + 1}/{len(SPECIES)}:{pass_index + 1}/{args.passes_per_species}] queued {species_id}: {prompt_id}', flush=True)
            result = wait_for(args.api, prompt_id, args.timeout)
            images = []
            for node in result.get('outputs', {}).values():
                for image in node.get('images', []):
                    source = OUTPUT_ROOT / image.get('subfolder', '') / image['filename']
                    target = output / source.name
                    Image.open(source).save(target)
                    item = {'choice_id': f'R{choice_index:03d}', 'species': species_id, 'zh_name': zh_name, 'seed': seed, 'prompt': prompt, 'negative': NEGATIVE, 'image': str(target)}
                    records.append(item)
                    images.append(str(target))
                    choice_index += 1
            print(json.dumps({'species': species_id, 'zh_name': zh_name, 'seed': seed, 'images': images}, ensure_ascii=False), flush=True)

    manifest_path = output / 'turtle_species_strict_repair_manifest.json'
    manifest_path.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet = output / 'turtle_species_strict_repair_contact_sheet.jpg'
    make_contact_sheet(records, contact_sheet)
    print(json.dumps({'manifest': str(manifest_path), 'contact_sheet': str(contact_sheet), 'images': len(records)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
