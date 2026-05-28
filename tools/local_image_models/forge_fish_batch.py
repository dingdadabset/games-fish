import argparse
import base64
import json
import math
import random
import shutil
import time
import urllib.request
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

DEFAULT_API = 'http://127.0.0.1:7860'
DEFAULT_MODEL = 'sd_xl_base_1.0.safetensors'
DEFAULT_OUTPUT = Path('G:/it/small_produce/capture_fish/results/generated_assets/fish_swim')
DEFAULT_NEGATIVE = (
    'text, watermark, logo, label, words, cropped body, cut off head, cut off tail, out of frame, '
    'multiple fish, duplicate fish, fish school, collage, grid, split image, comparison sheet, ghosting, motion blur, '
    'front view, top view, dead fish, cooked fish, fish on plate, hook, fishing line, human hands, aquarium scene, '
    'pedestal, stand, base, platform, floor, ground, rocks covering body, coral covering body, heavy shadow, '
    'flat 2d icon, simple geometric placeholder, lowpoly placeholder, plastic toy, blurry, low resolution, noisy, jpeg artifacts, '
    'extra fins, extra tail, extra eyes, deformed anatomy, broken silhouette, ugly artifacts'
)

STYLE_LOCK = (
    'unified premium arcade fishing game style, photorealistic 3D rendered creature, glossy wet scales, '
    'cinematic underwater blue rim lighting, crisp readable silhouette, clean pale cyan background, consistent camera angle'
)

FISH_STYLES = [
    'tropical clownfish with orange white stripes, cute readable silhouette',
    'blue tang fish with vivid sapphire body and yellow tail',
    'golden angelfish with long elegant fins and pearlescent scales',
    'pufferfish with rounded body, tiny fins, glossy yellow skin',
    'lionfish with dramatic striped fins and premium boss-like silhouette',
    'fantasy crystal fish with translucent fins and cyan glow',
    'small red reef fish with glossy scales and playful expression',
    'silver tuna-like fast fish with streamlined body',
    'green jade fantasy carp with flowing fins and gold accents',
    'deep sea lantern fish with subtle blue bioluminescent glow',
    'rainbow rare fish with iridescent scales and clean silhouette',
    'armored treasure fish with gold fins and turquoise body',
    'baby shark arcade creature, friendly but strong silhouette',
    'manta ray style fish creature, wide fins, elegant swimming shape',
    'dragon fish boss creature with long whiskers and glowing scales',
]

BASE_PROMPT = (
    'one single swimming fish game sprite, exactly one fish, full body side view, facing right, {style}, '
    'slightly curved dynamic swimming pose, tail gently bent, fins extended, entire fish visible, centered composition, '
    'isolated cutout on clean plain pale cyan background, ' + STYLE_LOCK + ', AAA mobile game asset, sharp focus, high detail, no text'
)

SWIM_POSES = [
    'neutral glide pose, body almost straight, tail centered, fins gently extended',
    'tail bends slightly upward, body makes a soft S curve, active swimming motion',
    'tail bends slightly downward, fins pushed back by water, lively swim cycle frame',
    'body arches gently upward, dorsal fin prominent, elegant forward motion',
    'body arches gently downward, tail flicking, dynamic but still side-view readable',
    'return glide pose, relaxed fins, same fish design, seamless swim cycle ending',
]


def post_json(url, data, timeout=900):
    req = urllib.request.Request(url, data=json.dumps(data).encode('utf-8'), headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return json.loads(response.read().decode('utf-8'))


def get_json(url, timeout=30):
    with urllib.request.urlopen(url, timeout=timeout) as response:
        return json.loads(response.read().decode('utf-8'))


def decode_image(data):
    if ',' in data:
        data = data.split(',', 1)[1]
    return base64.b64decode(data)


def encode_image(path):
    return base64.b64encode(Path(path).read_bytes()).decode('utf-8')


def make_txt2img_payload(args, prompt, seed):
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


def make_img2img_payload(args, init_image, prompt, seed):
    return {
        'init_images': [encode_image(init_image)],
        'prompt': prompt,
        'negative_prompt': args.negative,
        'seed': seed,
        'steps': args.steps,
        'cfg_scale': args.cfg,
        'width': args.width,
        'height': args.height,
        'sampler_name': args.sampler,
        'denoising_strength': args.denoising,
        'resize_mode': 1,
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
    if not image_paths:
        return
    rows = (len(image_paths) + columns - 1) // columns
    sheet = Image.new('RGB', (columns * thumb_size, rows * (thumb_size + 24)), 'white')
    from PIL import ImageDraw
    draw = ImageDraw.Draw(sheet)
    for index, path in enumerate(image_paths):
        img = Image.open(path).convert('RGBA')
        bg = Image.new('RGBA', img.size, (235, 250, 255, 255))
        bg.alpha_composite(img)
        bg.thumbnail((thumb_size, thumb_size), Image.LANCZOS)
        x = (index % columns) * thumb_size + (thumb_size - bg.width) // 2
        y = (index // columns) * (thumb_size + 24)
        sheet.paste(bg.convert('RGB'), (x, y))
        draw.text(((index % columns) * thumb_size + 6, y + thumb_size + 4), f'{index + 1:03d}', fill=(0, 0, 0))
    sheet.save(output_path, quality=92)


def cutout(image):
    image = image.convert('RGBA')
    width, height = image.size
    samples = [image.getpixel((x, y))[:3] for x, y in [(0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1), (width // 2, 0), (width // 2, height - 1)]]
    bg = tuple(sorted(channel)[len(channel) // 2] for channel in zip(*samples))
    alpha = Image.new('L', image.size, 0)
    pixels = image.load()
    alpha_pixels = alpha.load()
    for y in range(height):
        for x in range(width):
            r, g, b, a = pixels[x, y]
            dist = math.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)
            alpha_pixels[x, y] = min(255, max(0, int((dist - 20) * 6)))
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.6))
    image.putalpha(alpha)
    bbox = alpha.point(lambda value: 255 if value > 16 else 0).getbbox()
    return image.crop(bbox) if bbox else image


def enhance_image(path, output_path, scale):
    img = cutout(Image.open(path))
    if scale != 1:
        img = img.resize((img.width * scale, img.height * scale), Image.Resampling.LANCZOS)
    result = Image.new('RGBA', img.size, (0, 0, 0, 0))
    result.alpha_composite(img)
    result = ImageEnhance.Contrast(result).enhance(1.08)
    result = ImageEnhance.Sharpness(result).enhance(1.35)
    result = result.filter(ImageFilter.UnsharpMask(radius=1.2, percent=120, threshold=3))
    output_path.parent.mkdir(parents=True, exist_ok=True)
    result.save(output_path)


def make_swim_frames(path, output_dir, canvas=(768, 432), frames=6):
    subject = cutout(Image.open(path))
    output_dir.mkdir(parents=True, exist_ok=True)
    paths = []
    for index in range(frames):
        phase = index / frames * math.tau
        frame = subject.resize((max(1, int(subject.width * (1 + math.sin(phase) * 0.028))), max(1, int(subject.height * (1 - math.sin(phase) * 0.018)))), Image.Resampling.BICUBIC)
        frame = frame.rotate(math.sin(phase) * 1.6, resample=Image.Resampling.BICUBIC, expand=True)
        frame.thumbnail((int(canvas[0] * 0.9), int(canvas[1] * 0.9)), Image.Resampling.LANCZOS)
        image = Image.new('RGBA', canvas, (0, 0, 0, 0))
        x = (canvas[0] - frame.width) // 2 + int(math.cos(phase) * canvas[0] * 0.012)
        y = (canvas[1] - frame.height) // 2 + int(math.sin(phase * 1.2) * canvas[1] * 0.02)
        image.alpha_composite(frame, (x, y))
        out = output_dir / f'swim_{index + 1:02d}.png'
        image.save(out)
        paths.append(out)
    return paths


def generate(args):
    args.output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/sdapi/v1/sd-models')
    post_json(f'{args.api}/sdapi/v1/options', {'sd_model_checkpoint': args.model}, timeout=120)
    styles = FISH_STYLES[:]
    if args.shuffle_styles:
        random.Random(args.seed_start).shuffle(styles)
    image_paths = []
    manifest = []
    metadata_path = args.output / f'{args.prefix}_metadata.jsonl'
    with metadata_path.open('w', encoding='utf-8') as metadata:
        for index in range(args.count):
            seed = args.seed_start + index
            style = styles[index % len(styles)]
            prompt = BASE_PROMPT.format(style=style)
            print(f'[{index + 1}/{args.count}] seed={seed} style={style}')
            result = post_json(f'{args.api}/sdapi/v1/txt2img', make_txt2img_payload(args, prompt, seed))
            image_path = args.output / f'{args.prefix}_{index + 1:03d}_seed{seed}.png'
            image_path.write_bytes(decode_image(result['images'][0]))
            record = {'index': index + 1, 'seed': seed, 'style': style, 'prompt': prompt, 'negative': args.negative, 'image': str(image_path), 'info': result.get('info')}
            metadata.write(json.dumps(record, ensure_ascii=False) + '\n')
            manifest.append(record)
            image_paths.append(image_path)
            if args.sleep:
                time.sleep(args.sleep)
    manifest_path = args.output / f'{args.prefix}_manifest.json'
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet = args.output / f'{args.prefix}_contact_sheet.jpg'
    write_contact_sheet(image_paths, contact_sheet)
    print(json.dumps({'output': str(args.output), 'manifest': str(manifest_path), 'metadata': str(metadata_path), 'contact_sheet': str(contact_sheet)}, indent=2, ensure_ascii=False))


def cleanup(args):
    data = json.loads(Path(args.manifest).read_text(encoding='utf-8'))
    selected = {int(x.strip()) for x in args.selected.split(',') if x.strip()}
    manifest_dir = Path(args.manifest).parent
    rejected_dir = args.rejected_dir or (manifest_dir / '_rejected_unused')
    rejected_dir.mkdir(parents=True, exist_ok=True)
    kept = []
    removed = []
    for record in data:
        image = Path(record['image'])
        if int(record['index']) in selected:
            kept.append(record)
            continue
        if not image.exists():
            continue
        target = rejected_dir / image.name
        if args.delete:
            image.unlink()
            removed.append(str(image))
        else:
            shutil.move(str(image), str(target))
            removed.append(str(target))
    kept_manifest = manifest_dir / 'selected_only_manifest.json'
    kept_manifest.write_text(json.dumps(kept, indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps({'kept': len(kept), 'unused_cleaned': len(removed), 'mode': 'delete' if args.delete else 'move', 'selected_manifest': str(kept_manifest), 'rejected_dir': str(rejected_dir)}, indent=2, ensure_ascii=False))


def optimize(args):
    data = json.loads(Path(args.manifest).read_text(encoding='utf-8'))
    selected = {int(x.strip()) for x in args.selected.split(',') if x.strip()}
    args.output.mkdir(parents=True, exist_ok=True)
    selected_records = []
    enhanced_paths = []
    for record in data:
        if int(record['index']) not in selected:
            continue
        source = Path(record['image'])
        item_dir = args.output / f"fish_{record['index']:03d}_seed{record['seed']}"
        raw_copy = item_dir / source.name
        item_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, raw_copy)
        enhanced = item_dir / f"fish_{record['index']:03d}_enhanced_x{args.scale}.png"
        enhance_image(source, enhanced, args.scale)
        frames = make_swim_frames(enhanced, item_dir / 'transform_swim_frames', canvas=(args.canvas_width, args.canvas_height), frames=args.frames)
        enhanced_paths.append(enhanced)
        selected_records.append({**record, 'raw_copy': str(raw_copy), 'enhanced': str(enhanced), 'transform_swim_frames': [str(p) for p in frames]})
    manifest_path = args.output / 'selected_manifest.json'
    manifest_path.write_text(json.dumps(selected_records, indent=2, ensure_ascii=False), encoding='utf-8')
    write_contact_sheet(enhanced_paths, args.output / 'selected_enhanced_contact_sheet.jpg', thumb_size=240, columns=5)
    print(json.dumps({'output': str(args.output), 'selected': len(selected_records), 'manifest': str(manifest_path), 'contact_sheet': str(args.output / 'selected_enhanced_contact_sheet.jpg')}, indent=2, ensure_ascii=False))


def img2img_swim(args):
    data = json.loads(Path(args.selected_manifest).read_text(encoding='utf-8'))
    args.output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/sdapi/v1/sd-models')
    post_json(f'{args.api}/sdapi/v1/options', {'sd_model_checkpoint': args.model}, timeout=120)
    generated = []
    records = []
    for item in data:
        source = Path(item.get('enhanced') or item.get('raw_copy') or item['image'])
        fish_dir = args.output / f"fish_{item['index']:03d}_seed{item['seed']}"
        raw_dir = fish_dir / 'img2img_raw_frames'
        clean_dir = fish_dir / 'img2img_clean_frames'
        raw_dir.mkdir(parents=True, exist_ok=True)
        clean_dir.mkdir(parents=True, exist_ok=True)
        frames = []
        for frame_index in range(args.frames):
            pose = SWIM_POSES[frame_index % len(SWIM_POSES)]
            seed = args.seed_start + item['index'] * 100 + frame_index
            prompt = (
                f"same fish design and same colors as reference image, one single fish only, full body side view, facing right, {pose}, "
                f"{STYLE_LOCK}, isolated cutout game sprite, entire fish visible, sharp focus, no text"
            )
            result = post_json(f'{args.api}/sdapi/v1/img2img', make_img2img_payload(args, source, prompt, seed))
            raw_frame = raw_dir / f'swim_{frame_index + 1:02d}_seed{seed}.png'
            raw_frame.write_bytes(decode_image(result['images'][0]))
            clean_frame = clean_dir / f'swim_{frame_index + 1:02d}.png'
            enhance_image(raw_frame, clean_frame, 1)
            frames.append({'pose': pose, 'seed': seed, 'raw': str(raw_frame), 'clean': str(clean_frame)})
            generated.append(clean_frame)
            if args.sleep:
                time.sleep(args.sleep)
        records.append({**item, 'img2img_swim_frames': frames})
    manifest_path = args.output / 'img2img_swim_manifest.json'
    manifest_path.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet = args.output / 'img2img_swim_contact_sheet.jpg'
    write_contact_sheet(generated, contact_sheet, thumb_size=180, columns=args.frames)
    print(json.dumps({'output': str(args.output), 'manifest': str(manifest_path), 'contact_sheet': str(contact_sheet), 'frames': len(generated)}, indent=2, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description='Generate, clean, optimize, and animate swimming fish game assets through Forge API.')
    sub = parser.add_subparsers(dest='command', required=True)

    gen = sub.add_parser('generate')
    gen.add_argument('--api', default=DEFAULT_API)
    gen.add_argument('--model', default=DEFAULT_MODEL)
    gen.add_argument('--output', type=Path, default=DEFAULT_OUTPUT / 'batch_100_v1')
    gen.add_argument('--count', type=int, default=100)
    gen.add_argument('--seed-start', type=int, default=260519000)
    gen.add_argument('--width', type=int, default=1024)
    gen.add_argument('--height', type=int, default=640)
    gen.add_argument('--steps', type=int, default=28)
    gen.add_argument('--cfg', type=float, default=6.5)
    gen.add_argument('--sampler', default='DPM++ 2M')
    gen.add_argument('--negative', default=DEFAULT_NEGATIVE)
    gen.add_argument('--prefix', default='fish_swim')
    gen.add_argument('--shuffle-styles', action='store_true')
    gen.add_argument('--sleep', type=float, default=0.2)
    gen.set_defaults(func=generate)

    clean = sub.add_parser('cleanup')
    clean.add_argument('--manifest', required=True)
    clean.add_argument('--selected', required=True)
    clean.add_argument('--rejected-dir', type=Path)
    clean.add_argument('--delete', action='store_true')
    clean.set_defaults(func=cleanup)

    opt = sub.add_parser('optimize')
    opt.add_argument('--manifest', required=True)
    opt.add_argument('--selected', required=True)
    opt.add_argument('--output', type=Path, required=True)
    opt.add_argument('--scale', type=int, default=2)
    opt.add_argument('--frames', type=int, default=6)
    opt.add_argument('--canvas-width', type=int, default=768)
    opt.add_argument('--canvas-height', type=int, default=432)
    opt.set_defaults(func=optimize)

    swim = sub.add_parser('img2img-swim')
    swim.add_argument('--api', default=DEFAULT_API)
    swim.add_argument('--model', default=DEFAULT_MODEL)
    swim.add_argument('--selected-manifest', required=True)
    swim.add_argument('--output', type=Path, required=True)
    swim.add_argument('--frames', type=int, default=6)
    swim.add_argument('--seed-start', type=int, default=260520000)
    swim.add_argument('--width', type=int, default=1024)
    swim.add_argument('--height', type=int, default=640)
    swim.add_argument('--steps', type=int, default=22)
    swim.add_argument('--cfg', type=float, default=5.5)
    swim.add_argument('--sampler', default='DPM++ 2M')
    swim.add_argument('--denoising', type=float, default=0.32)
    swim.add_argument('--negative', default=DEFAULT_NEGATIVE)
    swim.add_argument('--sleep', type=float, default=0.2)
    swim.set_defaults(func=img2img_swim)

    args = parser.parse_args()
    args.func(args)


if __name__ == '__main__':
    main()
