import glob,json,os
for path in sorted(glob.glob(os.path.expanduser("~/Library/Logs/DiagnosticReports/*.ips")) + glob.glob("/Library/Logs/DiagnosticReports/*.ips")):
    if "WebKit" not in path: print("OTHER", path); continue
    head, body = open(path).read().split("\n", 1)
    d = json.loads(body)
    print("REPORT", os.path.basename(path), d.get("captureTime"), d.get("exception"), d.get("termination"), d.get("asi"))
    images = d["usedImages"]
    for at, t in enumerate(d["threads"]):
        crashed = t.get("triggered")
        name = t.get("name") or t.get("queue") or ""
        if crashed or "Worker" in name or at == 0:
            print("THREAD", at, "CRASHED" if crashed else "", name)
            for f in t["frames"][:32 if crashed else 14]: print("   ", images[f["imageIndex"]].get("name"), f.get("symbol", hex(f["imageOffset"]))[:150])
