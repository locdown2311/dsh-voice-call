"""Long-lived Kokoro worker used by the voice-call Host.

Reads one JSON request per line and writes one JSON response per line. The
response points to a temporary WAV file, which the Host reads and deletes.
Keeping the model loaded avoids paying its startup cost for every sentence.
"""
import json
import os
import sys
import tempfile
import wave

from kokoro_onnx import Kokoro


def main() -> None:
    if len(sys.argv) < 4:
        raise SystemExit("usage: kokoro_worker.py MODEL VOICES CACHE_DIR")
    model_path, voices_path, cache_dir = sys.argv[1:4]
    os.makedirs(cache_dir, exist_ok=True)
    kokoro = Kokoro(model_path, voices_path)
    print(json.dumps({"ready": True}), flush=True)

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        request_id = None
        try:
            request = json.loads(line)
            request_id = request.get("id")
            samples, sample_rate = kokoro.create(
                request["text"],
                voice=request.get("voice", "pf_dora"),
                speed=float(request.get("speed", 1.0)),
                lang=request.get("lang", "pt-br"),
            )
            pcm = (samples * 32767).clip(-32768, 32767).astype("int16").tobytes()
            descriptor, target = tempfile.mkstemp(suffix=".wav", dir=cache_dir)
            os.close(descriptor)
            with wave.open(target, "wb") as output:
                output.setnchannels(1)
                output.setsampwidth(2)
                output.setframerate(int(sample_rate))
                output.writeframes(pcm)
            print(
                json.dumps(
                    {
                        "id": request_id,
                        "ok": True,
                        "path": target,
                        "sampleRate": int(sample_rate),
                    }
                ),
                flush=True,
            )
        except Exception as error:  # noqa: BLE001 - the Host needs a structured reply
            print(
                json.dumps(
                    {
                        "id": request_id,
                        "ok": False,
                        "error": f"{type(error).__name__}: {error}",
                    }
                ),
                flush=True,
            )


if __name__ == "__main__":
    main()
