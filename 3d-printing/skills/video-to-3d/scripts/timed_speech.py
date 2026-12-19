"""Convert a private ElevenLabs word timestamp response to short review cues."""
import json
import sys
from pathlib import Path


def cues(words, offset=0):
    phrase = []
    for word in words:
        if word["type"] != "word":
            continue
        if phrase and (word["start"] - phrase[0]["start"] >= 5
                       or word["start"] - phrase[-1]["end"] > 1):
            yield phrase[0]["start"] + offset, phrase[-1]["end"] + offset, phrase
            phrase = []
        phrase.append(word)
    if phrase:
        yield phrase[0]["start"] + offset, phrase[-1]["end"] + offset, phrase


if __name__ == "__main__":
    data = json.loads(Path(sys.argv[1]).read_text())
    for start, end, words in cues(data["words"], float(sys.argv[2]) if len(sys.argv) > 2 else 0):
        print(f"{start:07.2f}–{end:07.2f}", " ".join(w["text"] for w in words))
