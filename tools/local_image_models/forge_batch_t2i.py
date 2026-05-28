import argparse
import base64
import json
import random
import time
import urllib.request
from pathlib import Path

DEFAULT_API = 'http://127.0.0.1:7860'
DEFAULT_MODEL = 'sd_xl_base_1.0.safetensors'
DEFAULT_OUTPUT = Path('G:/it/small_produce/capture_fish/results/generated_assets/treasure_chests')
DEFAULT_NEGATIVE = (
    'text, watermark, logo, signature, label, words, ui frame, border, cropped object, cut off, '
    'multiple chests, duplicate object, two chests, four chests, variants, comparison sheet, collage, grid, split image, '
    'open chest, opened lid, coins spilling out, open background scene, underwater scene, character, hands, '
    'pedestal, stand, base, platform, floor, ground, table, reflection on floor, heavy shadow on floor, '
    'flat simple icon, simple geometric placeholder, lowpoly placeholder, plastic toy, blurry, low resolution, noisy, jpeg artifacts, '
    'deformed, broken lock, broken hinges, asymmetrical box, broken silhouette, ugly artifacts'
)

TREASURE_CHEST_STYLES = [
    'ornate golden pirate treasure chest with red velvet lining and gemstone inlays',
    'ancient underwater coral-encrusted treasure chest with pearls and barnacles',
    'premium royal blue and gold treasure chest with sapphire ornaments',
    'dark cursed obsidian treasure chest with purple magical glow',
    'crystal treasure chest made of translucent aquamarine glass and silver trim',
    'cartoon luxury wooden treasure chest with polished brass bands and emerald lock',
    'sunken ship treasure chest covered in seaweed, gold coins spilling slightly',
    'futuristic ocean-tech treasure chest with glowing cyan energy core',
    'dragon-hoard treasure chest with red lacquer, gold claws, ruby lock',
    'ice treasure chest with frosted silver metal and blue crystal gems',
    'volcanic treasure chest with black iron bands and warm orange molten cracks',
    'mermaid treasure chest with shells, pearls, turquoise enamel, elegant curves',
    'ancient temple treasure chest with jade, gold patterns, carved stone details',
    'cute mobile game treasure chest, rounded shape, oversized gold lock, glossy finish',
    'legendary treasure chest with rainbow gems, radiant magical aura, premium reward feel',
]

BASE_PROMPT = (
    'one single closed treasure chest only, exactly one object, {style}, front three-quarter view, centered composition, '
    'isolated cutout game icon asset, entire chest visible, no coins spilling out, no scene, no floor, no platform, '
    'photorealistic 3D rendered arcade fishing game reward prop, glossy premium materials, crisp edges, '
    'high contrast readable silhouette, soft studio rim lighting, clean plain pale cyan background, '
    'AAA mobile game asset, sharp focus, high detail, no text'
)


def post_json(url, data, timeout=300):
    req = urllib.request.Request(
        url,
        data=json.dumps(data).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
    )
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return json.loads(response.read().decode('utf-8'))


def get_json(url, timeout=30):
    with urllib.request.urlopen(url, timeout=timeout) as response:
        return json.loads(response.read().decode('utf-8'))


def ensure_server(api):
    get_json(f'{api}/sdapi/v1/sd-models')


def set_model(api, model):
    if not model:
        return
    post_json(f'{api}/sdapi/v1/options', {'sd_model_checkpoint': model}, timeout=120)


def decode_image(data):
    if ',' in data:
        data = data.split(',', 1)[1]
    return base64.b64decode(data)


def make_payload(args, prompt, seed):
    return {
        'prompt': prompt,
        'negative_prompt': args.negative,
        'seed': seed,
        'steps': args.steps,
        'cfg_scale': args.cfg,
        'width': args.width,
        'height': args.height,
        'sampler_name': args.sampler,
        'batch_size': 1,
        'n_iter': 1,
        'restore_faces': False,
        'tiling': False,
        'do_not_save_samples': True,
        'do_not_save_grid': True,
        'override_settings': {'sd_model_checkpoint': args.model} if args.model else {},
        'override_settings_restore_afterwards': False,
    }


def write_contact_sheet(image_paths, output_path, thumb_size=192, columns=5):
    try:
        from PIL import Image, ImageDraw
    except Exception as exc:
        print(f'skip contact sheet: {exc}')
        return

    if not image_paths:
        return

    rows = (len(image_paths) + columns - 1) // columns
    sheet = Image.new('RGB', (columns * thumb_size, rows * (thumb_size + 24)), 'white')
    draw = ImageDraw.Draw(sheet)

    for index, path in enumerate(image_paths):
        img = Image.open(path).convert('RGB')
        img.thumbnail((thumb_size, thumb_size), Image.LANCZOS)
        x = (index % columns) * thumb_size + (thumb_size - img.width) // 2
        y = (index // columns) * (thumb_size + 24)
        sheet.paste(img, (x, y))
        draw.text(((index % columns) * thumb_size + 6, y + thumb_size + 4), f'{index + 1:03d}', fill=(0, 0, 0))

    sheet.save(output_path)


def main():
    parser = argparse.ArgumentParser(description='Batch-generate game asset candidates through Stable Diffusion WebUI Forge API.')
    parser.add_argument('--api', default=DEFAULT_API)
    parser.add_argument('--model', default=DEFAULT_MODEL)
    parser.add_argument('--output', type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument('--count', type=int, default=100)
    parser.add_argument('--seed-start', type=int, default=260518001)
    parser.add_argument('--width', type=int, default=1024)
    parser.add_argument('--height', type=int, default=1024)
    parser.add_argument('--steps', type=int, default=28)
    parser.add_argument('--cfg', type=float, default=6.5)
    parser.add_argument('--sampler', default='DPM++ 2M')
    parser.add_argument('--negative', default=DEFAULT_NEGATIVE)
    parser.add_argument('--prefix', default='treasure_chest')
    parser.add_argument('--shuffle-styles', action='store_true')
    parser.add_argument('--sleep', type=float, default=0.2)
    args = parser.parse_args()

    args.output.mkdir(parents=True, exist_ok=True)
    ensure_server(args.api)
    set_model(args.api, args.model)

    styles = TREASURE_CHEST_STYLES[:]
    if args.shuffle_styles:
        random.Random(args.seed_start).shuffle(styles)

    metadata_path = args.output / f'{args.prefix}_metadata.jsonl'
    manifest = {
        'api': args.api,
        'model': args.model,
        'count': args.count,
        'width': args.width,
        'height': args.height,
        'steps': args.steps,
        'cfg': args.cfg,
        'sampler': args.sampler,
        'negative': args.negative,
        'images': [],
    }

    image_paths = []
    with metadata_path.open('a', encoding='utf-8') as metadata:
        for index in range(args.count):
            seed = args.seed_start + index
            style = styles[index % len(styles)]
            prompt = BASE_PROMPT.format(style=style)
            payload = make_payload(args, prompt, seed)
            print(f'[{index + 1}/{args.count}] seed={seed} style={style}')
            result = post_json(f'{args.api}/sdapi/v1/txt2img', payload, timeout=900)

            for image_index, image_data in enumerate(result.get('images', [])):
                suffix = f'{index + 1:03d}' if len(result.get('images', [])) == 1 else f'{index + 1:03d}_{image_index + 1}'
                image_path = args.output / f'{args.prefix}_{suffix}_seed{seed}.png'
                image_path.write_bytes(decode_image(image_data))
                record = {
                    'index': index + 1,
                    'seed': seed,
                    'style': style,
                    'prompt': prompt,
                    'negative': args.negative,
                    'image': str(image_path),
                    'info': result.get('info'),
                }
                metadata.write(json.dumps(record, ensure_ascii=False) + '\n')
                metadata.flush()
                manifest['images'].append(record)
                image_paths.append(image_path)

            if args.sleep:
                time.sleep(args.sleep)

    manifest_path = args.output / f'{args.prefix}_manifest.json'
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet_path = args.output / f'{args.prefix}_contact_sheet.jpg'
    write_contact_sheet(image_paths, contact_sheet_path)

    print(json.dumps({
        'output': str(args.output),
        'metadata': str(metadata_path),
        'manifest': str(manifest_path),
        'contact_sheet': str(contact_sheet_path),
        'images': [str(path) for path in image_paths],
    }, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
