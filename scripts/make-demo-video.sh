#!/usr/bin/env bash
# Build demo.mp4 from the demo-cut screenrecord segments: 2 s title card + segments, capped at 3:00.
#   [TRIM_START=<s>] scripts/make-demo-video.sh <video-dir> <out.mp4>   (TRIM_START cuts the first segment's head)
set -euo pipefail
DIR="$1"; OUT="$2"
command -v ffmpeg >/dev/null || { sudo apt-get update -qq && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ffmpeg; }
mapfile -t SEGS < <(ls "$DIR"/rec_demo-cut_*.mp4 2>/dev/null | sort)
[ "${#SEGS[@]}" -gt 0 ] || { echo "no demo-cut segments in $DIR" >&2; exit 1; }
FONT="$(fc-match -f '%{file}' 'DejaVu Sans:bold' 2>/dev/null || true)"
[ -f "$FONT" ] || FONT=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
W=720; H=1600
args=(-f lavfi -i "color=c=0x07070B:s=${W}x${H}:d=2:r=30")
filter="[0:v]drawtext=fontfile=${FONT}:text='TAILRUNNER':fontcolor=0x00F0FF:fontsize=84:x=(w-tw)/2:y=(h/2)-110,"
filter+="drawtext=fontfile=${FONT}:text='Jack in. Scan your tail.':fontcolor=white:fontsize=44:x=(w-tw)/2:y=(h/2)+10,format=yuv420p,setsar=1[t];"
inputs="[t]"
i=1
for s in "${SEGS[@]}"; do
  if [ "$i" = 1 ] && [ "${TRIM_START:-0}" != 0 ]; then args+=(-ss "$TRIM_START"); fi
  args+=(-i "$s")
  filter+="[$i:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=0x07070B,fps=30,format=yuv420p,setsar=1[v$i];"
  inputs+="[v$i]"
  i=$((i + 1))
done
filter+="${inputs}concat=n=${i}:v=1:a=0[out]"
ffmpeg -y -loglevel warning "${args[@]}" -filter_complex "$filter" -map '[out]' \
  -c:v libx264 -preset veryfast -crf 28 -pix_fmt yuv420p -movflags +faststart -t 180 "$OUT"
ffprobe -v error -show_entries format=duration,size -of default=nw=1 "$OUT" >&2 || true
