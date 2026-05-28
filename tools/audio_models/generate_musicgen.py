#!/usr/bin/env python3
"""Generate local BGM drafts with Meta AudioCraft MusicGen."""

from __future__ import annotations

import argparse
import os
from pathlib import Path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generate a WAV music draft with AudioCraft MusicGen.")
    parser.add_argument("--prompt", required=True, help="Text prompt for the music loop.")
    parser.add_argument("--output", required=True, help="Output wav path.")
    parser.add_argument("--duration", type=float, default=20.0, help="Duration in seconds.")
    parser.add_argument("--model", default="facebook/musicgen-small", help="MusicGen model id or local model path.")
    parser.add_argument("--device", default="cuda", choices=["cuda", "cpu"], help="Generation device.")
    parser.add_argument("--top-k", type=int, default=250, help="Sampling top-k.")
    parser.add_argument("--top-p", type=float, default=0.0, help="Sampling top-p; 0 disables top-p.")
    parser.add_argument("--temperature", type=float, default=1.0, help="Sampling temperature.")
    parser.add_argument("--cfg-coef", type=float, default=3.0, help="Classifier-free guidance coefficient.")
    parser.add_argument("--hf-endpoint", default="", help="Optional Hugging Face endpoint or mirror URL.")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("HF_HOME", str(Path("G:/it/small_produce/capture_fish/models/huggingface_cache")))
    if args.hf_endpoint:
        os.environ["HF_ENDPOINT"] = args.hf_endpoint

    try:
      import soundfile as sf
      from audiocraft.models import MusicGen
    except Exception as exc:
      raise SystemExit(
        "AudioCraft is not installed in this Python environment. Install it in a dedicated venv first, then rerun. "
        f"Original error: {exc}"
      ) from exc

    model = MusicGen.get_pretrained(args.model, device=args.device)
    model.set_generation_params(
        duration=args.duration,
        top_k=args.top_k,
        top_p=args.top_p,
        temperature=args.temperature,
        cfg_coef=args.cfg_coef,
    )
    wav = model.generate([args.prompt], progress=True)[0].cpu().clamp(-1, 1)
    sf.write(str(output), wav.numpy().T, model.sample_rate, subtype="PCM_16")
    print(output)


if __name__ == "__main__":
    main()
