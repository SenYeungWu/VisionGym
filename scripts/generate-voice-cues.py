"""Generate calm, natural EN & ZH neural voice cues for VisionGym using edge-tts.

Usage:
    python scripts/generate-voice-cues.py
    python scripts/generate-voice-cues.py --force
"""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT / "src" / "lib" / "voice-cues.json"
OUT_DIR = ROOT / "public" / "audio"

VOICES = {
    "en": "en-US-AvaNeural",
    "zh": "zh-CN-XiaoxiaoNeural",
}
RATE = "-8%"


async def generate_one(cue_id: str, locale: str, text: str, force: bool) -> bool:
    target_dir = OUT_DIR / locale
    target_dir.mkdir(parents=True, exist_ok=True)
    out_file = target_dir / f"{cue_id}.mp3"

    if out_file.exists() and out_file.stat().st_size > 0 and not force:
        return False

    communicate = edge_tts.Communicate(text=text, voice=VOICES[locale], rate=RATE)
    await communicate.save(str(out_file))
    return True


async def main() -> None:
    force = "--force" in sys.argv
    cues = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))

    tasks = []
    for cue_id, texts in cues.items():
        for locale in ("en", "zh"):
            tasks.append((cue_id, locale, texts[locale]))

    generated = 0
    skipped = 0
    for cue_id, locale, text in tasks:
        did_gen = await generate_one(cue_id, locale, text, force)
        if did_gen:
            generated += 1
            print(f"[gen] {locale}/{cue_id}.mp3")
        else:
            skipped += 1

    print(f"Done. generated={generated}, skipped={skipped}, total={len(tasks)}")


if __name__ == "__main__":
    asyncio.run(main())
