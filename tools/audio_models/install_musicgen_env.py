#!/usr/bin/env python3
"""Create a dedicated AudioCraft/MusicGen environment for local audio drafts."""

from __future__ import annotations

import argparse
import subprocess
import sys
import venv
from pathlib import Path


def run(command: list[str]) -> None:
    print(" ".join(command))
    subprocess.check_call(command)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Install AudioCraft/MusicGen into a dedicated venv.")
    parser.add_argument("--venv", default="G:/it/small_produce/capture_fish/tools/audio_models/.venv", help="Virtual environment path.")
    parser.add_argument("--with-audiocraft", action="store_true", help="Install audiocraft now. Without this flag, only creates the venv and updates pip.")
    parser.add_argument("--install-torch", action="store_true", help="Download and install Torch into the venv. By default, reuse the base ComfyUI Python Torch packages.")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    venv_path = Path(args.venv)
    builder = venv.EnvBuilder(with_pip=True, clear=False, system_site_packages=not args.install_torch)
    builder.create(venv_path)
    cfg = venv_path / "pyvenv.cfg"
    if not args.install_torch and cfg.exists():
        cfg.write_text(cfg.read_text(encoding="utf-8").replace("include-system-site-packages = false", "include-system-site-packages = true"), encoding="utf-8")
    python = venv_path / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python")
    run([str(python), "-m", "pip", "install", "--upgrade", "pip", "setuptools", "wheel"])
    if args.with_audiocraft:
        if args.install_torch:
            run([str(python), "-m", "pip", "install", "torch", "torchaudio", "--index-url", "https://download.pytorch.org/whl/cu128"])
        run([str(python), "-m", "pip", "install", "--no-deps", "audiocraft", "encodec", "flashy", "julius", "num2words", "hydra_colorlog", "librosa", "soundfile"])
        run([str(python), "-m", "pip", "install", "spacy", "soxr", "audioread", "decorator", "msgpack", "dora-search", "treetable", "torchmetrics"])
    print(f"MusicGen venv ready: {python}")


if __name__ == "__main__":
    main()
