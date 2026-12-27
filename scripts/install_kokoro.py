"""Install pinned Kokoro wheels without relying on pip's dependency resolver."""
import json
import pathlib
import subprocess
import sys
import sysconfig
import urllib.request


PACKAGES = [
    ("kokoro-onnx", "0.7.0"),
    ("onnxruntime", "1.32.0"),
    ("numpy", "2.5.5"),
    ("phonemizer", "3.6.0"),
    ("espeakng-loader", "0.2.4"),
    ("joblib", "1.6.0"),
    ("cloudpickle", "3.1.3"),
    ("attrs", "26.1.0"),
    ("dlinfo", "2.0.0"),
    ("typing-extensions", "4.16.0"),
    ("flatbuffers", "26.12.11"),
    ("packaging", "26.4"),
    ("protobuf", "7.37.1"),
]


def current_platform() -> str:
    return sysconfig.get_platform().replace("-", "_").replace(".", "_")


def platform_ok(tag: str, platform: str) -> bool:
    if tag == "any":
        return True
    if platform.startswith("win"):
        return tag == platform
    if platform.startswith("linux"):
        architecture = platform.split("_")[-1]
        return tag.endswith("_" + architecture) and ("linux" in tag)
    if platform.startswith("macosx"):
        architecture = platform.split("_")[-1]
        return tag.startswith("macosx") and (tag.endswith("_" + architecture) or tag.endswith("_universal2"))
    return tag == platform


def python_ok(python_tags: str, abi_tags: str) -> bool:
    major, minor = sys.version_info[:2]
    current = f"cp{major}{minor}"
    for python_tag in python_tags.split("."):
        if python_tag in ("py3", f"py{major}{minor}", f"py{major}"):
            if "none" in abi_tags.split("."):
                return True
        if python_tag == current:
            if current in abi_tags.split(".") or "none" in abi_tags.split("."):
                return True
        if python_tag.startswith("cp") and "abi3" in abi_tags.split("."):
            try:
                version = python_tag[2:]
                if len(version) == 2 and int(version[0]) == major and int(version[1]) <= minor:
                    return True
            except ValueError:
                pass
    return False


def wheel_compatible(filename: str, platform: str) -> bool:
    if not filename.endswith(".whl"):
        return False
    parts = filename[:-4].split("-")
    if len(parts) < 5:
        return False
    python_tags, abi_tags, platform_tags = parts[-3], parts[-2], parts[-1]
    if not python_ok(python_tags, abi_tags):
        return False
    return any(platform_ok(tag, platform) for tag in platform_tags.split("."))


def download(url: str, target: pathlib.Path) -> None:
    if target.exists() and target.stat().st_size > 0:
        print(f"ok (existing): {target.name}", flush=True)
        return
    print(f"downloading: {target.name}", flush=True)
    request = urllib.request.Request(url, headers={"User-Agent": "dsh-voice-call/1.2"})
    temporary = target.with_suffix(target.suffix + ".part")
    with urllib.request.urlopen(request, timeout=180) as response, open(temporary, "wb") as output:
        total = int(response.headers.get("Content-Length") or 0)
        done = 0
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            output.write(chunk)
            done += len(chunk)
            if total and done // (16 * 1024 * 1024) != (done - len(chunk)) // (16 * 1024 * 1024):
                print(f"  {target.name}: {done / 1048576:.0f}/{total / 1048576:.0f} MB", flush=True)
    temporary.replace(target)


def main() -> None:
    root = pathlib.Path(__file__).resolve().parent.parent
    wheels_dir = root / "runtime" / "kokoro" / "wheels"
    wheels_dir.mkdir(parents=True, exist_ok=True)
    platform = current_platform()
    selected = []
    for name, version in PACKAGES:
        url = f"https://pypi.org/pypi/{name}/{version}/json"
        data = json.load(urllib.request.urlopen(url, timeout=60))
        files = data.get("releases", {}).get(version) or data.get("urls", [])
        candidates = [
            entry
            for entry in files
            if wheel_compatible(entry["filename"], platform)
        ]
        if not candidates:
            available = ", ".join(entry["filename"] for entry in files)
            raise RuntimeError(f"no compatible wheel for {name} {version} on {platform}: {available}")
        entry = candidates[0]
        target = wheels_dir / entry["filename"]
        download(entry["url"], target)
        selected.append(target)
    subprocess.check_call(
        [
            sys.executable,
            "-m",
            "pip",
            "install",
            "--disable-pip-version-check",
            "--no-index",
            "--no-deps",
            *[str(path) for path in selected],
        ]
    )
    print("Kokoro Python packages installed.", flush=True)


if __name__ == "__main__":
    main()
