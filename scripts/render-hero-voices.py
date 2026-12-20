"""Render original PT-BR character lines with eSpeak NG and FFmpeg."""
import json
import os
import subprocess
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
intros = json.loads((root / "src/game/presentation/intros.json").read_text(encoding="utf8"))
bosses = json.loads((root / "src/game/presentation/bossIntros.json").read_text(encoding="utf8"))
rivals = {
    f"{hero}-rival": {**voice, "line": voice["rivalLine"], "pitch": max(10, voice["pitch"] - 4)}
    for hero, voice in intros.items()
}
intros = {**intros, **rivals, **bosses}
output = root / "public/audio/voices"
output.mkdir(parents=True, exist_ok=True)
engine = os.environ.get("ESPEAK_BIN", "espeak-ng")
engine_path = os.environ.get("ESPEAK_DATA_PARENT")
options = [f"--path={engine_path}"] if engine_path else []

with tempfile.TemporaryDirectory() as directory:
    for hero, config in intros.items():
        wav = Path(directory) / f"{hero}.wav"
        subprocess.run([
            engine, *options, "-v", f"pt-br+{config['variant']}",
            "-p", str(config["pitch"]), "-s", str(config["speed"]),
            "-a", "95", "-w", str(wav), config["line"],
        ], check=True)
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-i", str(wav), "-af",
            "highpass=f=90,lowpass=f=6250,acompressor=threshold=0.13:ratio=2.4,"
            "alimiter=limit=0.76,afade=t=in:d=0.025",
            "-ac", "1", "-ar", "44100", "-b:a", "64k", str(output / f"{hero}.mp3"),
        ], check=True)
