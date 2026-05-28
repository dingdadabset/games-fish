from pathlib import Path

paths = [
    Path('G:/study/ai/software/ComfyUI-WAN2.1/ComfyUI/models/checkpoints'),
    Path('G:/it/small_produce/capture_fish/models'),
]

for root in paths:
    print(f'\n# {root}')
    if not root.exists():
        print('missing')
        continue
    for path in sorted(root.rglob('*')):
        if path.is_file() and path.suffix.lower() in {'.safetensors', '.ckpt', '.pt', '.bin', '.json', '.md'}:
            size = path.stat().st_size / (1024 ** 3)
            rel = path.relative_to(root)
            print(f'{rel} ({size:.2f} GB)')
