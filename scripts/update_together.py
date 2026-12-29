#!/usr/bin/env python3
"""Scrive data/together.json con i video (non le live) della playlist TOGETHER."""
import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

PLAYLIST = "PLMDEQRAC7mGs"
OUT = Path(__file__).resolve().parent.parent / "data" / "together.json"
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Cookie": "SOCS=CAI"})
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read().decode("utf-8", "replace")


def main():
    old = {v["id"]: v for v in json.loads(OUT.read_text())} if OUT.exists() else {}
    feed = ET.fromstring(get(f"https://www.youtube.com/feeds/videos.xml?playlist_id={PLAYLIST}"))
    entries = feed.findall("a:entry", NS)
    videos, seen, unknown = [], set(), []

    for e in entries:
        vid = e.findtext("yt:videoId", namespaces=NS)
        title = e.findtext("a:title", namespaces=NS)
        date = e.findtext("a:published", namespaces=NS)[:10]
        seen.add(vid)
        if vid not in old:
            page = get(f"https://www.youtube.com/watch?v={vid}")
            live = re.search(r'"isLiveContent":(true|false)', page)
            ok = re.search(r'"playabilityStatus":\{"status":"OK"', page)
            if not live:
                unknown.append(vid)
                continue
            if live.group(1) == "true" or not ok:
                continue
        videos.append({"id": vid, "title": re.sub(r"^Re-Upload\s+", "", title), "date": date})

    # Il feed mostra al massimo 15 video: oltre, si tengono quelli già noti.
    if len(entries) >= 15:
        videos += [v for k, v in old.items() if k not in seen]

    videos.sort(key=lambda v: v["date"], reverse=True)
    if videos or not old:
        OUT.write_text(json.dumps(videos, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(videos)} video in lista")
    if unknown:
        sys.exit(f"YouTube non ha risposto per: {', '.join(unknown)}")


if __name__ == "__main__":
    main()
