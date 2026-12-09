import json, subprocess, sys
frames = sys.argv[1]
durations = json.load(open(f"{frames}/durations.json"))
lines = []
for i, ms in enumerate(durations):
    lines += [f"file '{frames}/{i:04d}.png'", f"duration {ms / 1000}"]
lines.append(f"file '{frames}/{len(durations) - 1:04d}.png'")
open(f"{frames}/list.txt", "w").write("\n".join(lines) + "\n")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{frames}/list.txt",
  "-vf", "scale=280:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
  "-fps_mode", "vfr", "-loop", "0", sys.argv[2]], check=True)
subprocess.run(["gifsicle", "-O3", "--lossy=30", "-b", sys.argv[2]], check=True)
