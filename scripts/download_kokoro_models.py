"""Download the Kokoro ONNX model and voice pack used by the voice-call plugin."""
from pathlib import Path
from urllib.request import Request, urlopen
import sys


MODELS = {
    "kokoro-v1.0.onnx": (
        "https://github.com/thewh1teagle/kokoro-onnx/releases/download/"
        "model-files-v1.1/kokoro-v1.0.onnx"
    ),
    "voices-v1.0.bin": (
        "https://github.com/thewh1teagle/kokoro-onnx/releases/download/"
        "model-files-v1.1/voices-v1.0.bin"
    ),
}


def download(url: str, target: Path) -> None:
    if target.exists() and target.stat().st_size > 1_000_000:
        print(f"ok (existing): {target.name}", flush=True)
        return
    print(f"downloading: {target.name}", flush=True)
    request = Request(url, headers={"User-Agent": "dsh-voice-call/1.2"})
    temporary = target.with_suffix(target.suffix + ".part")
    with urlopen(request, timeout=300) as response, open(temporary, "wb") as output:
        total = int(response.headers.get("Content-Length") or 0)
        done = 0
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            output.write(chunk)
            done += len(chunk)
            if total and done // (32 * 1024 * 1024) != (done - len(chunk)) // (32 * 1024 * 1024):
                print(f"  {target.name}: {done / 1048576:.0f}/{total / 1048576:.0f} MB", flush=True)
    temporary.replace(target)
    print(f"saved: {target.name} ({target.stat().st_size} bytes)", flush=True)


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    models_dir = Path(sys.argv[1] if len(sys.argv) > 1 else root / "runtime" / "kokoro" / "models")
    models_dir.mkdir(parents=True, exist_ok=True)
    for name, url in MODELS.items():
        download(url, models_dir / name)


if __name__ == "__main__":
    main()
