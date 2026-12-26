"""Download the Piper voices used by the voice-call plugin."""
from pathlib import Path
from urllib.request import Request, urlopen
import sys


VOICES = {
    "pt_BR-helena-medium": (
        "https://huggingface.co/brunodbarros/piper-tts-pt_BR-helena-medium/resolve/main/"
    ),
    "pt_BR-faber-medium": (
        "https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/"
    ),
}


def download(url: str, target: Path) -> None:
    if target.exists() and target.stat().st_size > 0:
        print(f"ok (existing): {target.name}")
        return
    print(f"downloading: {target.name}")
    request = Request(url, headers={"User-Agent": "dsh-voice-call/1.0"})
    temporary = target.with_suffix(target.suffix + ".part")
    with urlopen(request, timeout=300) as response, open(temporary, "wb") as output:
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            output.write(chunk)
    temporary.replace(target)
    print(f"saved: {target.name} ({target.stat().st_size} bytes)")


def main() -> None:
    voices_dir = Path(sys.argv[1] if len(sys.argv) > 1 else "runtime/piper/voices")
    voices_dir.mkdir(parents=True, exist_ok=True)
    for voice, base in VOICES.items():
        for suffix in (".onnx", ".onnx.json"):
            download(base + voice + suffix, voices_dir / (voice + suffix))
    print(f"voices available in {voices_dir}")


if __name__ == "__main__":
    main()
