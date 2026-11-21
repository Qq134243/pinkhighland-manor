"""云参观批次2：钟表匠工具 / 古董藏品 / 地下室工坊 的 Lux3D 文生 3D 流水（报价 → 提交 → 查询下载）。
计划 plan2.json，日志 logs/batch2/，模型 models/batch2/。

用 Lux3D 技能自带的 python 运行（路径见 ~/.config/aholo-lux3d/connection.json 的 "python"）：
  lux3d_batch2.py quote            初始化独立任务日志 + 真实报价（免费，不生成）
  lux3d_batch2.py submit [id ...]  提交生成 —— 只有 logs/approval.json 存在（写明用户原话和预算）才会提交；
                                   提交前自动重新报价（报价只有约 5 分钟有效），总价超过预算就停
  lux3d_batch2.py poll             查询已提交的任务，成功的下载到 models/
密钥只在本进程内从私有凭据文件读取，不写进日志、命令或输出。
"""
import datetime
import json
import os
import subprocess
import sys

import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
LOGS = HERE / "logs" / "batch2"
MODELS = HERE / "models" / "batch2"
CONF = Path.home() / ".config/aholo-lux3d"
SKILL = Path.home() / ".codex/skills/aholo-lux3d"
sys.path.insert(0, str(SKILL / "core/runtime"))
import lux3d_client as client  # noqa: E402
from asset_uploader import upload_file  # noqa: E402

REGION = "cn"
HOST = "Claude Code"
MODEL = "claude-opus-5-5"
ENDPOINT = "/lux3d/v1/generate/text-to-3d/task/create"
PLAN = json.loads((HERE / "plan2.json").read_text())
ITEMS = PLAN["items"]
COMMON = PLAN["common"]
FREE_SLOTS = 5


def key():
    return json.loads((CONF / "credentials.json").read_text())["LUX3D_CN_API_KEY"]


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def load(p, d=None):
    p = Path(p)
    return json.loads(p.read_text()) if p.exists() else d


def save(p, v):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_name(p.name + ".tmp")
    tmp.write_text(json.dumps(v, ensure_ascii=False, indent=2) + "\n")
    os.chmod(tmp, 0o600)
    tmp.replace(p)


def record(operation, phase, call_id, **details):
    LOGS.mkdir(parents=True, exist_ok=True)
    os.chmod(LOGS, 0o700)
    item = dict(callId=call_id, operation=operation, phase=phase, time=now(),
                planVersion=PLAN["planVersion"], **details)
    with (LOGS / "execution.jsonl").open("a") as f:
        f.write(json.dumps(item, ensure_ascii=False) + "\n")


def redact(text):
    k = key()
    return str(text).replace(k, "[REDACTED]") if k else str(text)


def commerce(args):
    env = dict(os.environ)
    for name in ("LUX3D_API_KEY", "LUX3D_API_KEY_REGION", "LUX3D_CN_API_KEY", "LUX3D_GLOBAL_API_KEY"):
        env.pop(name, None)
    env["LUX3D_CN_API_KEY"] = key()
    cmd = [sys.executable, "-B", str(SKILL / "scripts/commerce.py"), *args,
           "--region", REGION, "--host-name", HOST]
    r = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=180)
    if r.returncode:
        raise RuntimeError(redact(r.stderr or r.stdout)[-1500:])
    return json.loads(r.stdout)


def init_journal():
    init = load(LOGS / "init.json")
    if init:
        return init
    cid = str(uuid.uuid4())
    record("collection_init", "start", cid, region=REGION, mode="openapi")
    init = commerce(["init", "--journal", str(LOGS / "collection.sqlite"), "--model-name", MODEL])
    save(LOGS / "init.json", init)
    record("collection_init", "finish", cid, pluginTaskId=init.get("pluginTaskId"))
    return init


def url_alive(url):
    try:
        import requests  # bundled env has certifi; plain urllib lacks the CA bundle there
        r = requests.head(url, timeout=20, allow_redirects=True)
        return 200 <= r.status_code < 400 and r.headers.get("Content-Type", "").startswith("image/")
    except Exception:
        return False


def ensure_uploads(check_alive=False):
    receipts = load(LOGS / "upload_receipts.json", {})
    for it in ITEMS:
        path = HERE / it["input"]
        r = receipts.get(it["id"])
        stale = r and (r.get("sourceMd5") != client_md5(path) or (check_alive and not url_alive(r["url"])))
        if r and not stale:
            continue
        cid = str(uuid.uuid4())
        record("upload_input", "start", cid, item=it["id"], path=str(path), region=REGION)
        res = upload_file(str(path), region=REGION, api_key=key(), timeout=30, poll_attempts=30)
        receipts[it["id"]] = res
        save(LOGS / "upload_receipts.json", receipts)
        record("upload_input", "finish", cid, item=it["id"], status="success", uploadKey=res.get("uploadKey"))
        print("输入图已上传：" + it["id"], flush=True)
    return receipts


def client_md5(path):
    import hashlib
    return hashlib.md5(Path(path).read_bytes()).hexdigest()


def body_for(it, receipts=None):
    return client.build_text_to_3d_payload(
        it["prompt"], version=it["version"], style=it["style"], faceCount=it["faceCount"],
        outputFormat=it["outputFormat"], enablePbr=it.get("enablePbr"), region=REGION)


def do_quote(todo, receipts, tag):
    init = init_journal()
    items, stepmap = {}, {}
    for it in todo:
        seq = str(len(items) + 1)
        items[seq] = {"endpoint": {"method": "POST", "path": ENDPOINT}, "parameters": {"body": body_for(it, receipts)}}
        stepmap[seq] = {"id": it["id"], "name": it["name"]}
    save(LOGS / f"quote_items_{tag}.json", items)
    save(LOGS / f"quote_step_map_{tag}.json", stepmap)
    plan_text = ("Complete plan (planVersion %d):\n" % PLAN["planVersion"]) + json.dumps(PLAN, ensure_ascii=False, indent=2)
    plan_text += "\n\nExact quoted calls (sequence -> body):\n" + json.dumps(items, ensure_ascii=False, indent=2)
    attachments = [dict(inputId="ref-basement", role="layout/style reference only (not sent to generation)",
                        localName="地下室.png", addedInVersion=1)]
    review = {
        "pluginTaskId": init["pluginTaskId"], "planVersion": PLAN["planVersion"], "plan": plan_text,
        "userInputs": [{"inputId": "request-1", "addedInVersion": 1, "text":
                        "Build a basement workshop (reference: vaulted stone cellar knife/metal workshop), make the 3F watchmaker room's "
                        "instruments/tools as real 3D, and add display cases of European antique/medieval collectibles on 3F. Text-to-3D, "
                        "style consistent with the manor's earlier models (hand_painted, G1, four-view off, GLB), 15k-30k faces, single "
                        "independent objects with no floor/room and a flat bottom. Quote only; spend only after explicit approval."}],
        "attachments": attachments,
        "context": {"model": MODEL},
    }
    save(LOGS / f"review_{tag}.json", review)
    cid = str(uuid.uuid4())
    record("quote", "start", cid, tag=tag, pluginTaskId=init["pluginTaskId"], itemCount=len(items))
    res = commerce(["quote", "--items", str(LOGS / f"quote_items_{tag}.json"), "--review", str(LOGS / f"review_{tag}.json"),
                    "--journal", str(LOGS / "collection.sqlite"), "--model-name", MODEL])
    save(LOGS / f"quote_{tag}.json", res)
    q = res["quote"]
    record("quote", "finish", cid, tag=tag, quoteId=q["quoteId"], reviewId=(q.get("review") or {}).get("reviewId"),
           total=q["estimatedCreditsTotal"], expiresAt=q["expiresAt"])
    return res, stepmap


def cmd_quote():
    receipts = {}
    res, stepmap = do_quote(ITEMS, receipts, "v1")
    a, q = res["account"], res["quote"]
    ctx = load(LOGS / "task_context.json", {})
    ctx.update(pluginTaskId=load(LOGS / "init.json")["pluginTaskId"], stage="quoted_awaiting_approval",
               quoteId=q["quoteId"], reviewId=(q.get("review") or {}).get("reviewId"),
               quotedTotal=q["estimatedCreditsTotal"], accountUniqueId=a.get("uniqueId"), region=REGION, mode="openapi")
    save(LOGS / "task_context.json", ctx)
    out = {
        "account": {k: a.get(k) for k in ("availableCredits", "member", "uniqueId")},
        "quote": {k: q.get(k) for k in ("quoteId", "pricingScope", "estimatedCreditsTotal", "quotedAt", "expiresAt")},
        "review": q.get("review"),
        "perItem": {stepmap[s]["id"]: c for s, c in q["details"].items()},
    }
    print(json.dumps(out, ensure_ascii=False, indent=2))


# ---- paid path: never runs without logs/approval.json written from the user's explicit approval ----
def state():
    return load(LOGS / "state.json", {})


def cmd_submit(ids):
    approval = load(LOGS / "approval.json")
    if not approval or not approval.get("budgetCredits"):
        sys.exit("没有用户批准记录（logs/approval.json，需含 words/budgetCredits）。不提交。")
    st = state()
    ledger = st.setdefault("ledger", [])
    committed = sum(e["credits"] for e in ledger)
    scope = approval.get("scope")
    allowed = set(scope) if isinstance(scope, list) else None
    todo = [it for it in ITEMS if (allowed is None or it["id"] in allowed)
            and (not ids or it["id"] in ids) and not (st.get(it["id"]) or {}).get("task")
            and (st.get(it["id"]) or {}).get("state") != "unknown"]
    if not todo:
        print("没有要提交的")
        return
    # free-tier concurrency: count our own unfinished tasks
    active = sum(1 for it in ITEMS if (st.get(it["id"]) or {}).get("task") and (st.get(it["id"]) or {}).get("status") in (None, 0, 1, 2))
    slots = (20 if approval.get("member") else FREE_SLOTS) - active
    todo = todo[:max(0, slots)]
    if not todo:
        print("并发位已满，稍后再 submit")
        return
    receipts = {}
    res, stepmap = do_quote(todo, receipts, "submit_" + datetime.datetime.now().strftime("%Y%m%d%H%M%S"))
    q = res["quote"]
    if committed + q["estimatedCreditsTotal"] > approval["budgetCredits"]:
        sys.exit(f"超出预算：已提交 {committed} + 本次 {q['estimatedCreditsTotal']} > {approval['budgetCredits']}。不提交。")
    for seq, info in stepmap.items():
        it = next(x for x in ITEMS if x["id"] == info["id"])
        body = body_for(it, receipts)
        cost = q["details"][seq]
        s = st.setdefault(it["id"], {})
        s.update(state="submitting", quoteId=q["quoteId"], credits=cost, body=body, startedAt=now(),
                 authorizationId=approval.get("authorizationId"))
        save(LOGS / "state.json", st)  # persist before POST: never resubmit blindly
        cid = str(uuid.uuid4())
        record("create_text_to_3d_task", "start", cid, item=it["id"], quoteId=q["quoteId"], credits=cost)
        try:
            tid = client.create_text_to_3d_task(body["prompt"], version=body["version"], style=body.get("style"),
                                                faceCount=body.get("faceCount"), outputFormat=body.get("outputFormat"),
                                                enablePbr=body.get("enablePbr"), region=REGION, api_key=key(),
                                                content_id=q["quoteId"])
            s.update(task=str(tid), state="accepted")
            ledger.append({"time": now(), "item": it["id"], "credits": cost, "task": str(tid)})
            save(LOGS / "state.json", st)
            record("create_text_to_3d_task", "finish", cid, item=it["id"], status="accepted", providerTaskId=str(tid))
            print(json.dumps({"submitted": it["id"], "task": str(tid), "credits": cost}), flush=True)
        except client.ApiBusinessRejection as e:
            s.update(state="rejected", error=str(getattr(e, "code", "")))
            save(LOGS / "state.json", st)
            record("create_text_to_3d_task", "finish", cid, item=it["id"], status="rejected", code=s["error"])
            print(json.dumps({"rejected": it["id"], "code": s["error"]}), flush=True)
            if s["error"] == "GENERATION_CONCURRENCY_LIMIT_EXCEEDED":
                s.pop("state", None); save(LOGS / "state.json", st)
            break
        except Exception as e:  # uncertain: keep allowance committed, never auto-resubmit
            s.update(state="unknown", error=type(e).__name__)
            ledger.append({"time": now(), "item": it["id"], "credits": cost, "task": None, "uncertain": True})
            save(LOGS / "state.json", st)
            record("create_text_to_3d_task", "finish", cid, item=it["id"], status="uncertain", error=type(e).__name__)
            print(json.dumps({"uncertain": it["id"], "error": type(e).__name__}), flush=True)
            break


def write_ready(st):
    """models/batch2/ready.json: finished, fully downloaded items for scene integration."""
    ready = {}
    for it in ITEMS:
        s = st.get(it["id"]) or {}
        if not s.get("done"):
            continue
        files = {Path(p).suffix.lstrip("."): p for p, _ in s.get("files", [])}
        ready[it["id"]] = {"name": it["name"], "zone": it["zone"], "approxRealSize": it["approxRealSize"],
                           "glb": files.get("glb"), "zip": files.get("zip"), "providerTaskId": s.get("task"),
                           "finishedAt": s.get("finishedAt")}
    MODELS.mkdir(parents=True, exist_ok=True)
    tmp = MODELS / "ready.json.tmp"
    tmp.write_text(json.dumps({"updatedAt": now(), "ready": ready}, ensure_ascii=False, indent=2) + "\n")
    tmp.replace(MODELS / "ready.json")


def cmd_poll():
    st = state()
    busy = 0
    renamed = False  # normalise earlier GLB-only downloads to <id>_glb.glb
    for it in ITEMS:
        s = st.get(it["id"]) or {}
        for f in s.get("files", []):
            p = Path(f[0])
            if p.suffix == ".glb" and not p.name.endswith("_glb.glb"):
                target = p.with_name(f"{it['id']}_glb.glb")
                if p.exists():
                    p.replace(target)
                f[0] = str(target)
                renamed = True
    if renamed:
        save(LOGS / "state.json", st)
        write_ready(st)
    for it in ITEMS:
        s = st.get(it["id"]) or {}
        if not s.get("task") or s.get("done") or s.get("failed"):
            continue
        try:
            t = client.get_task(s["task"], region=REGION, api_key=key())
        except Exception as e:
            print(json.dumps({"id": it["id"], "queryError": type(e).__name__}))
            busy += 1
            continue
        s["status"] = t.get("status")
        if s["status"] in (0, 1, 2):
            busy += 1
        elif s["status"] == 3:
            try:
                MODELS.mkdir(parents=True, exist_ok=True)
                expected = client.generation_result_formats(it["version"], it["outputFormat"])
                base = MODELS / (f"{it['id']}_glb.glb" if expected == ["glb"] else it["id"])
                files = client.download_requested_models(client.parse_task_outputs(t), str(base), expected)
                s.update(done=True, files=[[p, n] for p, n in files], finishedAt=now())
                st[it["id"]] = s
                save(LOGS / "state.json", st)
                write_ready(st)
            except Exception as e:
                s["downloadError"] = type(e).__name__ + ": " + redact(e)[:200]
        else:
            s["failed"] = f"status {s['status']}"
        st[it["id"]] = s
        save(LOGS / "state.json", st)
        print(json.dumps({"id": it["id"], "status": s["status"], "done": bool(s.get("done")), "failed": s.get("failed")}, ensure_ascii=False))
    print(json.dumps({"busy": busy}))


if __name__ == "__main__":
    argv = sys.argv[1:]
    cmd = argv[0] if argv else ""
    try:
        if cmd == "quote":
            cmd_quote()
        elif cmd == "submit":
            cmd_submit(argv[1:])
        elif cmd == "poll":
            cmd_poll()
        else:
            print(__doc__)
    except SystemExit:
        raise
    except Exception as exc:
        print(redact(exc), file=sys.stderr)
        sys.exit(1)
