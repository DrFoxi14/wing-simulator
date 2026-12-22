"""Regenerate the portable Auto Mix demo from the companion rehearsal fixture."""

import argparse
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import sys


def main():
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument("project", type=Path, help="Local wing-sim-to-real project")
	project = parser.parse_args().project.resolve()
	assets = Path(__file__).resolve().parent
	for source, dest in (
		("mix-agent/src/wing-vocal-activity.js", "vocal-activity.js"),
		("reflex-core/src/spectrum.js", "spectrum.js"),
		("bridge/src/wing-monitor-reflex.js", "monitor-reflex.js"),
		("bridge/src/wing-concert-meter.js", "meter.js"),
	):
		script = (project / source).read_text()
		(assets / dest).write_text(script.replace("../../reflex-core/src/spectrum.js", "./spectrum.js"))
	with TemporaryDirectory() as temp:
		subprocess.run([sys.executable, project / "mix-agent/scripts/wing_concert_fixture.py", temp, "25", "--unscheduled"],
			check=True, cwd=project, env={**os.environ,"PYTHONPATH":os.pathsep.join(map(str,(project,project / "mix-agent/src")))})
		manifest = json.loads((Path(temp) / "score.json").read_text())
		block = manifest["frames"] * 4
		source = (Path(temp) / "stage.f32").read_bytes()
		with (assets / "demo.bin").open("wb") as output:
			for i, channel in enumerate(manifest["inputs"]):
				data = subprocess.run(["ffmpeg","-v","error","-f","f32le","-ar","48000","-ac","1","-i","pipe:0",
					"-c:a","libmp3lame","-b:a","64k","-f","mp3","pipe:1"], check=True,
					input=source[i*block:(i+1)*block],stdout=subprocess.PIPE).stdout
				channel["clip"] = [output.tell(),len(data)]
				output.write(data)
		manifest.pop("duration")
		(assets / "demo.json").write_text(json.dumps(manifest,ensure_ascii=False,indent="\t")+"\n")


if __name__ == "__main__":
	main()
