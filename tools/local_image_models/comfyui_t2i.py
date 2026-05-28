import argparse
import json
import time
import urllib.request
import uuid
from pathlib import Path

COMFYUI_ROOT = Path('G:/study/ai/software/ComfyUI-WAN2.1/ComfyUI')
OUTPUT_ROOT = COMFYUI_ROOT / 'output'
DEFAULT_API = 'http://127.0.0.1:8188'
DEFAULT_MODEL = 'sd_xl_base_1.0.safetensors'
DEFAULT_NEGATIVE = (
    'text, watermark, logo, signature, label, ui, frame, border, cropped subject, cut off tail, '
    'multiple animals, duplicate subject, collage, grid, split body, ghosting, blurry, low resolution, '
    'flat 2d icon, simple geometric placeholder, plastic toy, pedestal, stand, floor, ground, '
    'bad anatomy, deformed fins, extra fins, extra limbs, broken silhouette, ugly artifacts'
)


def post_json(url, data):
    req = urllib.request.Request(url, data=json.dumps(data).encode('utf-8'), headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.loads(response.read().decode('utf-8'))


def get_json(url):
    with urllib.request.urlopen(url, timeout=30) as response:
        return json.loads(response.read().decode('utf-8'))


def workflow(args):
    return {
        '1': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': args.model}},
        '2': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['1', 1], 'text': args.prompt}},
        '3': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['1', 1], 'text': args.negative}},
        '4': {'class_type': 'EmptyLatentImage', 'inputs': {'width': args.width, 'height': args.height, 'batch_size': args.batch_size}},
        '5': {
            'class_type': 'KSampler',
            'inputs': {
                'model': ['1', 0],
                'positive': ['2', 0],
                'negative': ['3', 0],
                'latent_image': ['4', 0],
                'seed': args.seed,
                'steps': args.steps,
                'cfg': args.cfg,
                'sampler_name': args.sampler,
                'scheduler': args.scheduler,
                'denoise': 1.0,
            },
        },
        '6': {'class_type': 'VAEDecode', 'inputs': {'samples': ['5', 0], 'vae': ['1', 2]}},
        '7': {'class_type': 'SaveImage', 'inputs': {'images': ['6', 0], 'filename_prefix': args.prefix}},
    }


def wait_for(api, prompt_id, timeout_seconds):
    deadline = time.time() + timeout_seconds
    while time.time() < deadline:
        history = get_json(f'{api}/history/{prompt_id}')
        if prompt_id in history:
            return history[prompt_id]
        time.sleep(2)
    raise TimeoutError(f'ComfyUI prompt timed out: {prompt_id}')


def main():
    parser = argparse.ArgumentParser(description='Generate text-to-image outputs through local ComfyUI API.')
    parser.add_argument('--api', default=DEFAULT_API)
    parser.add_argument('--model', default=DEFAULT_MODEL)
    parser.add_argument('--prompt', required=True)
    parser.add_argument('--negative', default=DEFAULT_NEGATIVE)
    parser.add_argument('--width', type=int, default=1024)
    parser.add_argument('--height', type=int, default=1024)
    parser.add_argument('--batch-size', type=int, default=1)
    parser.add_argument('--steps', type=int, default=28)
    parser.add_argument('--cfg', type=float, default=7.0)
    parser.add_argument('--sampler', default='dpmpp_2m')
    parser.add_argument('--scheduler', default='karras')
    parser.add_argument('--seed', type=int, default=123456)
    parser.add_argument('--prefix', default='claude_t2i/output')
    parser.add_argument('--timeout', type=int, default=600)
    args = parser.parse_args()

    payload = {'client_id': str(uuid.uuid4()), 'prompt': workflow(args)}
    response = post_json(f'{args.api}/prompt', payload)
    prompt_id = response['prompt_id']
    print(f'queued {prompt_id}')
    item = wait_for(args.api, prompt_id, args.timeout)

    images = []
    for node in item.get('outputs', {}).values():
        for image in node.get('images', []):
            images.append(str(OUTPUT_ROOT / image.get('subfolder', '') / image['filename']))

    print(json.dumps({'prompt_id': prompt_id, 'images': images}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
