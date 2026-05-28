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
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/background_turret/undersea_maps_v1'

THEMES = [
    (
        'reef_day',
        'tropical coral reef shallow sea, bright premium arcade fishing game arena, colorful coral gardens around the border, turquoise water depth',
    ),
    (
        'shipwreck_night',
        'dark deep sea shipwreck arena, broken wooden pirate ship wreckage on the edges, glowing blue water, treasure hints around border',
    ),
    (
        'temple_ruins',
        'ancient underwater temple ruins arena, carved stone ruins and statues around the border, mystical teal light, sandy readable center',
    ),
    (
        'glowing_abyss',
        'glowing abyss boss arena, bioluminescent coral and alien deep sea plants around edges, deep blue black ocean depth, dramatic cyan glow',
    ),
    (
        'crystal_kelp',
        'crystal kelp canyon underwater arena, luminous crystals and flowing kelp on both edges, clear blue playable center, premium fantasy ocean map',
    ),
]

STYLE = (
    'top-down photorealistic 3D arcade fishing game underwater arena, true ocean map, 16:9 wide background, '
    'clean readable playable center for fish bullets nets and HUD, rich layered environment details around the border only, '
    'coral rocks seaweed kelp bubbles and particles near edges, soft underwater blue green depth, cinematic volumetric light rays, '
    'subtle caustics, premium mobile fishing arcade game map, cohesive composition, high detail environment art, sharp focus, '
    'no characters, no fish, no UI, no text'
)

NEGATIVE = (
    'text, watermark, logo, words, labels, UI, buttons, frame, border, title, white guide lines, giant white strokes, grid, '
    'map markers, compass, characters, fish, animals, boats, humans, flat vector placeholder, simple geometric shapes, plain gradient, '
    'empty blue background, black screen, collage, split image, duplicate scene, cluttered center, blocked gameplay center, horizon landscape, '
    'beach, sky, land, city, room, aquarium glass, screenshot, low resolution, blurry, jpeg artifacts, overexposed, harsh outlines, '
    'black bars, broken image blocks, signature'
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
        '4': {'class_type': 'EmptyLatentImage', 'inputs': {'width': args.width, 'height': args.height, 'batch_size': 1}},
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
    thumb_w = 320
    thumb_h = 180
    label_h = 36
    columns = 1
    sheet = Image.new('RGB', (thumb_w * columns, len(items) * (thumb_h + label_h)), (10, 28, 40))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['image']).convert('RGB')
        image.thumbnail((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        y0 = index * (thumb_h + label_h)
        sheet.paste(image, ((thumb_w - image.width) // 2, y0))
        draw.text((8, y0 + thumb_h + 5), f"{item['choice_id']} {item['theme']} seed {item['seed']}", fill=(235, 248, 255))
    sheet.save(output, quality=92)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--api', default=DEFAULT_API)
    parser.add_argument('--model', default=DEFAULT_MODEL)
    parser.add_argument('--output', default=str(DEFAULT_OUTPUT))
    parser.add_argument('--width', type=int, default=1280)
    parser.add_argument('--height', type=int, default=720)
    parser.add_argument('--steps', type=int, default=30)
    parser.add_argument('--cfg', type=float, default=7.0)
    parser.add_argument('--sampler', default='dpmpp_2m')
    parser.add_argument('--scheduler', default='karras')
    parser.add_argument('--seed-start', type=int, default=260620001)
    parser.add_argument('--timeout', type=int, default=900)
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/system_stats')

    records = []
    for index, (theme_id, description) in enumerate(THEMES, start=1):
        seed = args.seed_start + index - 1
        prompt = f'{description}, {STYLE}'
        prefix = f'background_turret/undersea_maps_v1/{theme_id}'
        payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(args, prompt, seed, prefix)}
        response = post_json(f'{args.api}/prompt', payload)
        prompt_id = response['prompt_id']
        print(f'[{index}/{len(THEMES)}] queued {theme_id}: {prompt_id}', flush=True)
        result = wait_for(args.api, prompt_id, args.timeout)
        for node in result.get('outputs', {}).values():
            for image in node.get('images', []):
                source = OUTPUT_ROOT / image.get('subfolder', '') / image['filename']
                target = output / f'{theme_id}.png'
                Image.open(source).convert('RGB').save(target, optimize=True)
                records.append({
                    'choice_id': f'{index:03d}',
                    'theme': theme_id,
                    'seed': seed,
                    'prompt': prompt,
                    'negative': NEGATIVE,
                    'image': str(target),
                })

    manifest_path = output / 'undersea_map_candidates_manifest.json'
    manifest_path.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet = output / 'undersea_map_candidates_contact_sheet.jpg'
    make_contact_sheet(records, contact_sheet)
    print(json.dumps({'manifest': str(manifest_path), 'contact_sheet': str(contact_sheet), 'images': len(records)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
