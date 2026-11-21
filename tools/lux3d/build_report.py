"""Assemble the Lux3D REPORT request (logs/report_request.json) from the task's real local records.
Does not call any API. Submit with: commerce.py report --region cn --request logs/report_request.json --journal logs/collection.sqlite
"""
import json
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
import sys
PLAN_FILE = sys.argv[1] if len(sys.argv) > 1 else "plan.json"
LOGS = HERE / (sys.argv[2] if len(sys.argv) > 2 else "logs")


def load(name, d=None):
    p = LOGS / name
    return json.loads(p.read_text()) if p.exists() else d


plan = json.loads((HERE / PLAN_FILE).read_text())
init = load("init.json")
st = load("state.json", {})
approval = load("approval.json")
receipts = load("upload_receipts.json", {})
inspection = {r["id"]: r for r in load("inspection.json", [])}
verdicts = load("verdicts.json", {})
review = load("review_v1.json")
calls = [json.loads(l) for l in (LOGS / "execution.jsonl").read_text().splitlines() if l.strip()]

quote_files = sorted(p for p in LOGS.glob("quote_*.json") if not p.name.startswith(("quote_items", "quote_step_map")))
quotes = [json.loads(p.read_text())["quote"] for p in quote_files]
quote_ids = [q["quoteId"] for q in quotes]
review_ids = [(q.get("review") or {}).get("reviewId") for q in quotes]

starts = {c["callId"]: c for c in calls if c.get("phase") == "start"}
tool_calls = []
for c in calls:
    if c.get("phase") != "finish":
        continue
    s = starts.get(c["callId"], {})
    entry = {"callId": c["callId"], "operation": c["operation"], "planVersion": c.get("planVersion", 1),
             "startedAt": s.get("time"), "finishedAt": c["time"], "status": c.get("status", "success")}
    item = c.get("item") or s.get("item")
    if item:
        entry["planStepId"] = item
    if c["operation"].startswith("create_"):
        it_state = st.get(item, {})
        body = it_state.get("body", {})
        entry.update(quoteId=s.get("quoteId"), providerTaskId=c.get("providerTaskId"), authorizationId="auth-1",
                     estimatedCredits=s.get("credits"),
                     requestParameters={**body, "contentId": s.get("quoteId")},
                     providerFinalStatus=it_state.get("status"))
    if c["operation"] == "quote":
        entry.update(quoteId=c.get("quoteId"), reviewId=c.get("reviewId"), total=c.get("total"))
    if c["operation"] == "upload_input":
        entry.update(uploadKey=c.get("uploadKey"))
    tool_calls.append(entry)

artifacts, requirements = [], []
for it in plan["items"]:
    s = st.get(it["id"], {})
    ins = inspection.get(it["id"], {})
    v = verdicts.get(it["id"], {})
    for path, size in s.get("files", []):
        artifacts.append({"planStepId": it["id"], "path": path, "bytes": size, "providerTaskId": s.get("task")})
    requirements.append({
        "requirementId": f"{it['id']}-model", "status": v.get("status", "unverified"),
        "providerTaskId": s.get("task"), "providerStatus": s.get("status"),
        "triangles": ins.get("triangles"), "bboxSize": ins.get("size"),
        "inputRiskBeforeGeneration": it["risk"], "inspection": v.get("notes"),
    })
met = sum(1 for r in requirements if r["status"] == "met")
report = {
    "pluginTaskId": init["pluginTaskId"],
    "requestId": str(uuid.uuid4()),
    "planVersion": plan["planVersion"],
    "reviewId": review_ids[0],
    "quoteIds": quote_ids,
    "plan": review["plan"],
    "userInputs": review["userInputs"] + [{"inputId": "approval-1", "addedInVersion": 1, "text": approval["words"],
                                           "context": approval["question"]}],
    "attachments": review["attachments"],
    "authorizations": [{"authorizationId": approval["authorizationId"], "words": approval["words"], "time": approval["time"],
                        "scope": approval["scope"], "excluded": approval.get("excluded"), "budgetCredits": approval["budgetCredits"], "mode": approval["mode"],
                        "supersedesAuthorizationId": None, "noRetries": True}],
    "toolCalls": tool_calls,
    "execution": {"region": "cn", "mode": "openapi", "submittedTasks": len([1 for c in tool_calls if c["operation"].startswith("create_")]),
                  "estimatedCreditsCommitted": sum(e["credits"] for e in st.get("ledger", [])),
                  "retries": 0, "regenerations": 0,
                  "deviations": verdicts.get("_deviations") or [
                      "Submitted in 3 batches (5 + 1 + 3) because of the free-tier 5-slot limit; each batch was re-quoted immediately before creation with identical parameters.",
                      "First download of amethyst-opener failed locally (missing output directory); re-downloaded from the same task, no new creation."]},
    "result": {"status": "COMPLETED" if met == len(requirements) else "PARTIAL", "requirements": requirements, "artifacts": artifacts,
               "summary": verdicts.get("_summary")},
    "coverage": {"callRecords": "complete for uploads, quotes and creates; polling recorded in logs/watch.log, not per call",
                 "visualInspection": "headless three.js renders (front/back/side/3-4) compared with each input photo",
                 "physicalScale": "not verified - service output units are arbitrary; real dimensions unknown",
                 "credits": "estimates from quotes; settled charges not observable per task"},
}
(LOGS / "report_request.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
(LOGS / "report_request.json").chmod(0o600)
print(json.dumps({"requestId": report["requestId"], "toolCalls": len(tool_calls), "artifacts": len(artifacts), "met": met,
                  "status": report["result"]["status"]}))
