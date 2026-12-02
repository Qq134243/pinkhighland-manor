"""PinkHighland · 魔搭创空间入口

这是一个纯前端的 Three.js 第一人称云参观：3D 画面全部在玩家自己的浏览器里渲染（WebGL），
服务器只负责把静态文件发出去。所以创空间选最基础的 CPU 配置即可，不需要 GPU。

- 用 Gradio SDK 启动（魔搭要求 Gradio 空间提供真实的 /config 接口）；
- 游戏本体挂在 /site/ 下，首页用一个铺满全屏的 iframe 把它嵌进来；
- 也可以直接访问 /site/index.html。

本地试跑：
    pip install -r requirements.txt
    python app.py            # 然后打开 http://127.0.0.1:7860/
"""
from __future__ import annotations

import asyncio
import mimetypes
import os
import re
import tempfile
from pathlib import Path
from urllib.parse import urlparse

from starlette.responses import FileResponse, PlainTextResponse, Response

ROOT = Path(__file__).resolve().parent
PORT = int(os.getenv("PORT", "7860"))

# 只对外发这些目录里的这些类型，别的一律 404（app.py、tools/ 之类不会被下载走）
PUBLIC_DIRS = {"js", "css", "assets", "vendor"}
MEDIA_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".glb": "model/gltf-binary",
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".wasm": "application/wasm",
}
for _ext, _type in MEDIA_TYPES.items():
    mimetypes.add_type(_type.split(";")[0], _ext)

# ── Git LFS 指针自动还原 ────────────────────────────────────────────────
# 用魔搭网页上传时，二进制文件（.glb / .jpg）可能被换成一百多字节的 LFS “指针”，
# 真文件躺在 LFS 仓库里。空间启动时如果没有把它们取回来，浏览器拿到的就是指针，模型加载会失败。
# 这里在第一次被请求时按 LFS 协议把真文件取回并缓存，省得重新上传。
# 仓库地址优先读环境变量 PH_LFS_BATCH_URL，其次从 .git/config 里的 origin 推出来。
LFS_HEADER = b"version https://git-lfs.github.com/spec/v1"
LFS_OID_RE = re.compile(rb"^oid sha256:([0-9a-fA-F]{64})\s*$", re.M)
LFS_SIZE_RE = re.compile(rb"^size (\d+)\s*$", re.M)
LFS_ALLOWED_HOSTS = ("modelscope.cn", "aliyuncs.com")
_lfs_locks: dict[str, asyncio.Lock] = {}
_lfs_cache_dir: Path | None = None


def _lfs_batch_url() -> str:
    url = os.getenv("PH_LFS_BATCH_URL", "").strip()
    if url:
        return url
    config = ROOT / ".git" / "config"
    try:
        match = re.search(r"url\s*=\s*(\S+)", config.read_text(encoding="utf-8", errors="ignore"))
    except OSError:
        return ""
    if not match:
        return ""
    origin = re.sub(r"//[^@/]+@", "//", match.group(1)).rstrip("/")  # 去掉地址里的账号口令
    if not origin.startswith("http"):
        return ""
    if not origin.endswith(".git"):
        origin += ".git"
    return origin + "/info/lfs/objects/batch"


def _cache_dir() -> Path | None:
    global _lfs_cache_dir
    if _lfs_cache_dir is not None:
        return _lfs_cache_dir
    for base in (ROOT, Path(tempfile.gettempdir())):
        candidate = base / ".ph-lfs-cache"
        try:
            candidate.mkdir(parents=True, exist_ok=True)
            probe = candidate / ".probe"
            probe.write_bytes(b"ok")
            probe.unlink()
            _lfs_cache_dir = candidate
            return candidate
        except OSError:
            continue
    return None


def _is_pointer(path: Path) -> bool:
    try:
        return path.stat().st_size < 1024 and path.read_bytes().startswith(LFS_HEADER)
    except OSError:
        return False


async def _fetch_lfs(oid: str, size: int) -> bytes | None:
    import httpx

    batch = _lfs_batch_url()
    if not batch:
        return None
    payload = {"operation": "download", "transfers": ["basic"], "objects": [{"oid": oid, "size": size}]}
    headers = {"Accept": "application/vnd.git-lfs+json", "Content-Type": "application/vnd.git-lfs+json"}
    try:
        timeout = httpx.Timeout(connect=10.0, read=90.0, write=15.0, pool=10.0)
        async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
            reply = await client.post(batch, json=payload, headers=headers)
            if reply.status_code != 200:
                print(f"PinkHighland: LFS batch returned {reply.status_code}", flush=True)
                return None
            action = ((reply.json().get("objects") or [{}])[0].get("actions") or {}).get("download") or {}
            href = action.get("href")
            if not href:
                return None
            host = (urlparse(href).hostname or "").lower()
            if not any(host == h or host.endswith("." + h) for h in LFS_ALLOWED_HOSTS):
                print(f"PinkHighland: refusing to fetch LFS files from unknown host {host}", flush=True)
                return None
            result = await client.get(href, headers={k: v for k, v in (action.get("header") or {}).items() if v})
            if result.status_code != 200 or (size and len(result.content) != size):
                return None
            return result.content
    except Exception as exc:  # 网络问题不该让整个服务挂掉
        print(f"PinkHighland: LFS fetch failed ({type(exc).__name__})", flush=True)
        return None


async def _resolve_pointer(pointer: Path) -> tuple[Path | None, bytes | None]:
    raw = pointer.read_bytes()
    oid_match = LFS_OID_RE.search(raw)
    if not oid_match:
        return None, None
    oid = oid_match.group(1).decode("ascii").lower()
    size_match = LFS_SIZE_RE.search(raw)
    size = int(size_match.group(1)) if size_match else 0
    cache = _cache_dir()
    cached = cache / oid if cache else None
    if cached and cached.is_file() and (not size or cached.stat().st_size == size):
        return cached, None
    async with _lfs_locks.setdefault(oid, asyncio.Lock()):
        if cached and cached.is_file() and (not size or cached.stat().st_size == size):
            return cached, None
        content = await _fetch_lfs(oid, size)
        if content is None:
            return None, None
        if cached:
            try:
                tmp = cached.with_name(oid + ".part")
                tmp.write_bytes(content)
                os.replace(tmp, cached)
                return cached, None
            except OSError:
                pass
        return None, content


def _resolve_public(relative: str) -> Path | None:
    """把 URL 里的相对路径换成磁盘上的文件；越界、非公开目录、非公开类型一律返回 None。"""
    rel = Path(relative)
    if rel.is_absolute() or ".." in rel.parts or not rel.parts:
        return None
    if relative != "index.html" and rel.parts[0] not in PUBLIC_DIRS:
        return None
    if rel.suffix.lower() not in MEDIA_TYPES:
        return None
    path = (ROOT / rel).resolve()
    if not path.is_relative_to(ROOT) or not path.is_file():
        return None
    return path


# ── AI 管家：转发到魔搭 API-Inference（OpenAI 兼容）──────────────────────
# 令牌只放在服务器：创空间“设置 → 环境变量”加 MODELSCOPE_API_KEY（选“密钥”类型；魔搭账号要先绑定阿里云）。
# 规则提示词在 butler.json，由服务器拼装，浏览器只能送“问题 + 当前藏品资料”，不能改规则，
# 所以这个接口不能被拿去当通用聊天代理。没配令牌时返回 offline，页面改用馆方资料回答。
import json as _json
import time as _time

_BUTLER = _json.loads((ROOT / "butler.json").read_text(encoding="utf-8")) if (ROOT / "butler.json").is_file() else {}
_butler_hits: dict[str, list[float]] = {}
_butler_cool: dict[str, float] = {}


def _butler_key() -> str:
    return (os.getenv("MODELSCOPE_API_KEY") or os.getenv("MODELSCOPE_TOKEN") or os.getenv("LLM_API_KEY") or "").strip()


def _clip(value, n: int) -> str:
    return str(value or "")[:n]


def _butler_messages(req: dict) -> list[dict] | None:
    mode = req.get("mode")
    if mode not in ("chat", "polish"):
        return None
    item = req.get("item") if isinstance(req.get("item"), dict) else {}
    item = {k: _clip(item.get(k), 600 if k == "text" else 80) for k in ("id", "title", "en", "kind", "floor", "text", "by", "year", "at", "source")}
    catalogue = _clip(req.get("catalogue"), 4000)
    system = "\n".join(_BUTLER.get("system", []))
    system += "\nCurrent item: " + _json.dumps(item, ensure_ascii=False)
    if mode == "chat":
        system += "\nManor catalogue (name · floor · kind): " + catalogue + "\n" + _BUTLER.get("chat_task", "")
        history = []
        for m in (req.get("history") or [])[-6:]:
            if isinstance(m, dict) and m.get("role") in ("user", "assistant"):
                history.append({"role": m["role"], "content": _clip(m.get("content"), 600)})
        question = _clip(req.get("question"), 600).strip()
        if not question:
            return None
        return [{"role": "system", "content": system}, *history, {"role": "user", "content": question}]
    system += "\n" + _BUTLER.get("polish_task", "")
    note = _clip(req.get("note"), 200).strip()
    return [{"role": "system", "content": system}, {"role": "user", "content": "My visitor note: " + (note or "(not written yet — please write one line from the item name)")}]


async def _butler(scope, receive, send) -> None:
    async def reply(status: int, data: dict):
        await Response(_json.dumps(data, ensure_ascii=False), status_code=status, media_type="application/json",
                       headers={"Cache-Control": "no-store"})(scope, receive, send)

    key = _butler_key()
    if scope.get("method") == "GET":
        await reply(200, {"online": bool(key)})
        return
    if scope.get("method") != "POST":
        await reply(405, {"ok": False, "error": "method"})
        return
    body = bytearray()
    while True:
        message = await receive()
        if message["type"] == "http.request":
            body.extend(message.get("body") or b"")
            if len(body) > 24000:
                await reply(413, {"ok": False, "error": "too_large"})
                return
            if not message.get("more_body", False):
                break
        elif message["type"] == "http.disconnect":
            return
    if not key:
        await reply(200, {"ok": False, "offline": True, "error": "no_key"})
        return
    # 简单限流：同一来源 3 秒一次、一小时 60 次
    client = (scope.get("client") or ("?",))[0]
    for name, value in scope.get("headers", []):
        if name == b"x-forwarded-for":
            client = value.decode("latin-1").split(",")[0].strip()
    now = _time.time()
    hits = [t for t in _butler_hits.get(client, []) if now - t < 3600]
    if (hits and now - hits[-1] < 3) or len(hits) >= 60:
        await reply(429, {"ok": False, "error": "rate"})
        return
    hits.append(now)
    _butler_hits[client] = hits
    try:
        messages = _butler_messages(_json.loads(bytes(body).decode("utf-8")))
    except ValueError:
        messages = None
    if not messages:
        await reply(400, {"ok": False, "error": "bad_request"})
        return
    import httpx

    base = (os.getenv("LLM_BASE_URL") or _BUTLER.get("base_url") or "https://api-inference.modelscope.cn/v1").rstrip("/")
    models = [m.strip() for m in (os.getenv("LLM_MODEL") or _BUTLER.get("models", "")).split(",") if m.strip()]
    last = ""
    async with httpx.AsyncClient(timeout=httpx.Timeout(connect=10.0, read=50.0, write=10.0, pool=10.0)) as http:
        for model in models:
            if _butler_cool.get(model, 0) > now:
                continue
            payload = {"model": model, "messages": messages, "temperature": 0.6, "max_tokens": 400, "stream": False,
                       "enable_thinking": False, "chat_template_kwargs": {"enable_thinking": False}}
            try:
                r = await http.post(base + "/chat/completions", json=payload, headers={"Authorization": "Bearer " + key})
                if r.status_code == 400 and "thinking" in r.text:
                    payload.pop("enable_thinking", None)
                    payload.pop("chat_template_kwargs", None)
                    r = await http.post(base + "/chat/completions", json=payload, headers={"Authorization": "Bearer " + key})
                if r.status_code in (401, 403):
                    print("PinkHighland butler: the ModelScope token is invalid, or the account is not linked to Alibaba Cloud.", flush=True)
                    await reply(200, {"ok": False, "offline": True, "error": "auth"})
                    return
                if r.status_code != 200:
                    last = f"{model}: HTTP {r.status_code}"
                    _butler_cool[model] = _time.time() + (120 if r.status_code == 429 else 600)
                    continue
                text = (r.json()["choices"][0]["message"].get("content") or "").strip()
                text = re.sub(r"<think>.*?</think>", "", text, flags=re.S).strip()
                if text:
                    await reply(200, {"ok": True, "text": text[:600], "model": model})
                    return
                last = f"{model}: empty"
            except (httpx.HTTPError, ValueError, KeyError, IndexError) as exc:
                last = f"{model}: {type(exc).__name__}"
                _butler_cool[model] = _time.time() + 60
    print("PinkHighland butler: no model answered " + last, flush=True)
    await reply(200, {"ok": False, "offline": True, "error": "upstream"})


class SiteMiddleware:
    """把 /site/ 下的请求直接当静态文件发出去，其余交给 Gradio。"""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return
        path = scope.get("path", "")
        if path == "/site":
            path = "/site/"
        if not path.startswith("/site/"):
            await self.app(scope, receive, send)
            return
        relative = path[len("/site/"):] or "index.html"
        if relative == "api/butler":
            await _butler(scope, receive, send)
            return
        target = _resolve_public(relative)
        if target is None:
            await PlainTextResponse("Not found", status_code=404)(scope, receive, send)
            return
        suffix = target.suffix.lower()
        # 代码和页面每次都向服务器确认（改了能立刻生效）；模型和图片可以让浏览器记一天
        cache = "no-cache" if suffix in {".html", ".js", ".css", ".json"} else "public, max-age=86400"
        headers = {"Cache-Control": cache}
        if _is_pointer(target):
            cached, inline = await _resolve_pointer(target)
            if cached is not None:
                await FileResponse(cached, media_type=MEDIA_TYPES[suffix], headers=headers)(scope, receive, send)
            elif inline is not None:
                await Response(inline, media_type=MEDIA_TYPES[suffix], headers=headers)(scope, receive, send)
            else:
                await PlainTextResponse(
                    "This file is still a Git LFS pointer in the repository and could not be fetched automatically. "
                    "Push the real file with git (with git-lfs installed), or set the PH_LFS_BATCH_URL environment variable.",
                    status_code=503,
                )(scope, receive, send)
            return
        await FileResponse(target, media_type=MEDIA_TYPES[suffix], headers=headers)(scope, receive, send)


# Gradio 默认会给内容留边距、加页脚；这里把外壳清成一个零边距的全屏容器。
SHELL_CSS = (
    "<style>"
    "html,body{height:100%!important;margin:0!important;padding:0!important;overflow:hidden!important;background:#120d0a!important;}"
    ".gradio-container,.gradio-container .wrap,.gradio-container main,.gradio-container .column,"
    ".gradio-container .block,.gradio-container .html-container,.gradio-container .prose{"
    "max-width:none!important;width:100%!important;padding:0!important;margin:0!important;min-height:0!important;position:static!important;}"
    ".gradio-container footer{display:none!important;}"
    "</style>"
)
FRAME = (
    '<iframe src="site/index.html" title="PinkHighland Manor" allow="fullscreen; autoplay; gamepad" allowfullscreen '
    'style="position:fixed;inset:0;display:block;width:100%;height:100%;border:0;z-index:2147483647;background:#120d0a"></iframe>'
)


def create_app():
    import gradio as gr
    from fastapi import FastAPI

    with gr.Blocks(title="PinkHighland Manor") as demo:
        gr.HTML(SHELL_CSS + FRAME)
    application = gr.mount_gradio_app(FastAPI(), demo, path="/")
    application.add_middleware(SiteMiddleware)
    return application


app = create_app()

if __name__ == "__main__":
    import uvicorn

    missing = [p for p in ("index.html", "assets/models.json", "vendor/three/three.module.js") if not (ROOT / p).is_file()]
    if missing:
        print("PinkHighland: missing files " + ", ".join(missing) + " (make sure the whole folder was uploaded)", flush=True)
    pointers = [p for p in (ROOT / "assets").rglob("*") if p.is_file() and _is_pointer(p)]
    if pointers:
        print(f"PinkHighland: found {len(pointers)} LFS pointer files; they will be fetched on first access "
              f"(repository: {_lfs_batch_url() or 'unknown, set PH_LFS_BATCH_URL'})", flush=True)
    uvicorn.run(app, host="0.0.0.0", port=PORT)
