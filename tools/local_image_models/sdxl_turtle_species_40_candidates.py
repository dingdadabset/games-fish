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
DEFAULT_OUTPUT = PROJECT_ROOT / 'results/generated_assets/fish_swim/turtle_species_40_candidates_v1'

SPECIES = [
    ('green_sea_turtle', '绿海龟', 'green sea turtle, olive green oval shell, pale yellow plastron, broad front flippers, gentle streamlined sea turtle'),
    ('hawksbill_turtle', '玳瑁海龟', 'hawksbill sea turtle, amber brown tortoiseshell scutes, narrow beak-like head, elegant patterned flippers'),
    ('loggerhead_turtle', '赤蠵龟', 'loggerhead sea turtle, large warm brown head, reddish brown rugged shell, powerful ocean flippers'),
    ('leatherback_turtle', '棱皮龟', 'leatherback sea turtle, dark navy black ridged leathery shell, white speckles, long strong front flippers'),
    ('olive_ridley_turtle', '榄蠵龟', 'olive ridley sea turtle, compact olive gray round shell, small head, smooth agile ocean flippers'),
    ('kemps_ridley_turtle', '肯氏龟', 'Kemps ridley sea turtle, small gray green heart shaped shell, pale underside, compact sea turtle silhouette'),
    ('flatback_turtle', '平背龟', 'flatback sea turtle, broad flat olive shell, cream belly edge, wide gentle flippers, readable heavy silhouette'),
    ('diamondback_terrapin', '钻纹龟', 'diamondback terrapin, gray skin with black speckles, diamond patterned shell, small webbed feet, brackish marsh turtle'),
    ('red_eared_slider', '红耳龟', 'red eared slider turtle, green striped head, bright red ear stripe, domed green shell, webbed feet'),
    ('yellow_bellied_slider', '黄腹滑龟', 'yellow bellied slider turtle, yellow striped face and belly, dark green shell, friendly freshwater turtle'),
    ('painted_turtle', '锦龟', 'painted turtle, black olive shell with red yellow rim markings, striped head, colorful freshwater turtle'),
    ('map_turtle', '地图龟', 'map turtle, olive shell with fine contour map line patterns, small sawback ridge, striped head'),
    ('musk_turtle', '麝香龟', 'musk turtle, small dark oval shell, bright thin facial stripes, compact bottom-walking turtle'),
    ('mud_turtle', '泥龟', 'mud turtle, smooth dark brown shell, sturdy small body, yellow chin markings, compact freshwater turtle'),
    ('snapping_turtle', '鳄龟', 'common snapping turtle, rough dark shell, powerful head and tail, prehistoric rugged turtle silhouette'),
    ('alligator_snapping_turtle', '大鳄龟', 'alligator snapping turtle, spiked ridged shell, heavy armored body, strong hooked beak, prehistoric boss turtle'),
    ('softshell_turtle', '软壳龟', 'softshell turtle, flat leathery round shell, long snorkel nose, webbed paddle feet, olive spotted skin'),
    ('spiny_softshell_turtle', '刺鳖', 'spiny softshell turtle, flat sandy shell with tiny dark spots, flexible rim, long nose, fast swimming turtle'),
    ('matamata_turtle', '玛塔龟', 'matamata turtle, leaf shaped rugged head, bark brown shell, fringed skin, exotic Amazon turtle'),
    ('pig_nosed_turtle', '猪鼻龟', 'pig nosed turtle, smooth gray shell, pig-like snout, large paddle flippers, cute river turtle'),
    ('snake_necked_turtle', '蛇颈龟', 'snake necked turtle, very long curved neck, small head, oval shell, graceful side-neck freshwater turtle'),
    ('side_necked_turtle', '侧颈龟', 'side-necked turtle, head tucked sideways, dark oval shell, warm yellow markings, tropical river turtle'),
    ('cooter_turtle', '甜甜圈龟', 'river cooter turtle, broad green shell with yellow rings, striped head, sturdy herbivore freshwater turtle'),
    ('box_turtle', '箱龟', 'box turtle, high domed shell with orange yellow pattern, sturdy legs, bright terrestrial turtle adapted as game sprite'),
    ('ornate_box_turtle', '锦箱龟', 'ornate box turtle, black domed shell with golden starburst lines, small orange markings, premium tiny turtle'),
    ('wood_turtle', '木雕龟', 'wood turtle, sculpted brown shell rings, orange neck and legs, natural riverbank turtle'),
    ('spotted_turtle', '斑点龟', 'spotted turtle, black shell with bright yellow dots, small cute body, clean high contrast turtle'),
    ('bog_turtle', '沼泽龟', 'bog turtle, tiny dark shell, orange cheek patches, compact rare turtle silhouette'),
    ('blandings_turtle', '布氏龟', 'Blandings turtle, domed dark shell with yellow speckles, bright yellow throat, gentle smiling turtle'),
    ('european_pond_turtle', '欧洲泽龟', 'European pond turtle, dark shell with golden flecks, yellow dotted skin, sleek freshwater turtle'),
    ('reeves_turtle', '中华草龟', 'Reeves turtle, three raised shell keels, brown black shell, thin yellow head stripes, classic Asian turtle'),
    ('chinese_softshell_turtle', '中华鳖', 'Chinese softshell turtle, olive flat round soft shell, long tube nose, mottled pattern, fast river swimmer'),
    ('golden_coin_turtle', '金钱龟', 'golden coin turtle, golden brown three-keeled shell, yellow head stripes, high value treasure turtle'),
    ('big_headed_turtle', '大头龟', 'big headed turtle, oversized armored head, long tail, rugged brown shell, rare mountain stream turtle'),
    ('asian_leaf_turtle', '亚洲叶龟', 'Asian leaf turtle, leaf shaped brown shell, serrated rim, warm orange face markings, forest stream turtle'),
    ('indian_roofed_turtle', '印度棱背龟', 'Indian roofed turtle, high roof-like shell ridge, green brown shell, red orange head accents'),
    ('indian_tent_turtle', '印度帐篷龟', 'Indian tent turtle, tent shaped shell peak, olive brown shell, yellow striped head, ornate river turtle'),
    ('radiated_tortoise', '放射陆龟', 'radiated tortoise, black domed shell with bright yellow starburst pattern, premium golden tortoise adapted as arcade turtle'),
    ('galapagos_tortoise', '加拉帕戈斯象龟', 'Galapagos tortoise, massive dark saddle shell, long neck, giant ancient turtle boss silhouette'),
    ('sulcata_tortoise', '苏卡达陆龟', 'African spurred tortoise, sandy tan rugged shell, thick legs, desert armored turtle adapted as game sprite'),
    ('greek_tortoise', '希腊陆龟', 'Greek tortoise, warm tan black patterned shell, compact rounded body, classic land turtle silhouette'),
    ('leopard_tortoise', '豹纹陆龟', 'leopard tortoise, high yellow shell with black leopard blotches, elegant large patterned tortoise'),
    ('indian_star_tortoise', '印度星龟', 'Indian star tortoise, black shell with sharp cream star lines, jewel-like premium turtle'),
    ('pancake_tortoise', '薄饼陆龟', 'pancake tortoise, very flat flexible tan shell, slim body, unusual low profile turtle'),
    ('fantasy_crystal_turtle', '水晶宝龟', 'fantasy crystal treasure turtle, sapphire crystal shell plates, gold rim accents, glowing cyan eyes, premium arcade reward turtle'),
]

STYLE = (
    'one single swimming turtle game sprite, exactly one turtle, full body side view, facing right, '
    'head, shell, four flippers or legs, and tail visible, slightly dynamic swimming pose, entire turtle visible, centered composition, '
    'floating in empty space, direct-use transparent RGBA PNG sprite, clean alpha cutout, opaque readable turtle body, '
    'no background card, no matte fringe, no shadow, perfectly plain solid pale cyan background only as chroma-key fallback, '
    'studio product render, no environment, unified premium arcade fishing game style, photorealistic 3D rendered creature, '
    'glossy wet shell, detailed shell scutes, studio blue rim lighting, crisp readable silhouette, consistent camera angle, '
    'AAA mobile game asset, sharp focus, high detail, no text'
)

NEGATIVE = (
    'text, watermark, logo, label, words, cropped body, cut off head, cut off shell, cut off flippers, cut off tail, out of frame, '
    'multiple turtles, duplicate turtle, second turtle, turtle group, repeated body, collage, grid, split image, comparison sheet, '
    'ghosting, motion blur, front view, top view, bottom view, dead turtle, cooked turtle, human hands, aquarium scene, underwater scene, '
    'ocean background, reef, coral, rocks, bubbles, light rays, caustics, water surface, horizon, pedestal, stand, base, platform, floor, '
    'ground, table, reflection, cast shadow, drop shadow, background card, rectangular background, cyan fringe, white halo, dark matte, '
    'gray background, white background, gradient background, rocks covering body, coral covering body, heavy shadow, transparent body, '
    'smoky body, glass body, unreadable silhouette, flat 2d icon, simple geometric placeholder, lowpoly placeholder, plastic toy, blurry, '
    'low resolution, noisy, jpeg artifacts, extra head, extra legs, extra flippers, extra tail, deformed anatomy, broken shell, ugly artifacts'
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
    raise TimeoutError(f'ComfyUI prompt timed out: {prompt_id}')


def make_contact_sheet(items: list[dict], output: Path) -> None:
    thumb_w, thumb_h, label_h = 220, 138, 46
    columns = 5
    rows = (len(items) + columns - 1) // columns
    sheet = Image.new('RGB', (thumb_w * columns, rows * (thumb_h + label_h)), (18, 56, 66))
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(items):
        image = Image.open(item['image']).convert('RGBA')
        bg = Image.new('RGBA', image.size, (226, 248, 252, 255))
        bg.alpha_composite(image)
        bg.thumbnail((thumb_w - 14, thumb_h - 14), Image.Resampling.LANCZOS)
        x0 = index % columns * thumb_w
        y0 = index // columns * (thumb_h + label_h)
        sheet.paste(bg.convert('RGB'), (x0 + (thumb_w - bg.width) // 2, y0 + 7 + (thumb_h - bg.height) // 2))
        draw.text((x0 + 7, y0 + thumb_h + 3), f"{item['choice_id']} {item['species'][:18]}", fill=(238, 250, 255))
        draw.text((x0 + 7, y0 + thumb_h + 22), f"{item['zh_name']} seed {item['seed']}", fill=(186, 224, 232))
    sheet.save(output, quality=94)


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
    parser.add_argument('--passes-per-species', type=int, default=1)
    parser.add_argument('--seed-start', type=int, default=260526400)
    parser.add_argument('--timeout', type=int, default=900)
    parser.add_argument('--species-limit', type=int, default=0)
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    get_json(f'{args.api}/system_stats')

    species_items = SPECIES[:args.species_limit] if args.species_limit > 0 else SPECIES
    records = []
    choice_index = 1
    for species_index, (species_id, zh_name, description) in enumerate(species_items):
        for pass_index in range(args.passes_per_species):
            seed = args.seed_start + species_index * 100 + pass_index
            prompt = f'{description}, {STYLE}'
            prefix = f'fish_swim/turtle_species_40_candidates_v1/{species_id}_{pass_index + 1:02d}'
            payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(args, prompt, seed, prefix)}
            response = post_json(f'{args.api}/prompt', payload)
            prompt_id = response['prompt_id']
            print(f'[{species_index + 1}/{len(species_items)}:{pass_index + 1}/{args.passes_per_species}] queued {species_id}: {prompt_id}', flush=True)
            result = wait_for(args.api, prompt_id, args.timeout)
            images = []
            for node in result.get('outputs', {}).values():
                for image in node.get('images', []):
                    source = OUTPUT_ROOT / image.get('subfolder', '') / image['filename']
                    target = output / source.name
                    Image.open(source).save(target)
                    item = {
                        'choice_id': f'{choice_index:03d}',
                        'species': species_id,
                        'zh_name': zh_name,
                        'seed': seed,
                        'prompt': prompt,
                        'negative': NEGATIVE,
                        'image': str(target),
                    }
                    records.append(item)
                    images.append(str(target))
                    choice_index += 1
            print(json.dumps({'species': species_id, 'zh_name': zh_name, 'seed': seed, 'images': images}, ensure_ascii=False), flush=True)

    manifest_path = output / 'turtle_species_40_candidates_manifest.json'
    manifest_path.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding='utf-8')
    contact_sheet = output / 'turtle_species_40_candidates_contact_sheet.jpg'
    make_contact_sheet(records, contact_sheet)
    species_manifest = output / 'turtle_species_40_species_manifest.json'
    species_manifest.write_text(json.dumps([{'species': item[0], 'zh_name': item[1], 'description': item[2]} for item in species_items], indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps({'manifest': str(manifest_path), 'species_manifest': str(species_manifest), 'contact_sheet': str(contact_sheet), 'species_count': len(species_items), 'images': len(records)}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
