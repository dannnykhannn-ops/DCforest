#!/bin/bash
# Builds the full tour: cards + trimmed scenes + framed phone scene + music.
set -e
T=$(dirname "$0"); cd $T; mkdir -p seg-ur; [ -z "$KEEP" ] && rm -f seg-ur/*.mp4; rm -f seg-ur/list.txt
ENC="-c:v libx264 -preset medium -crf 21 -pix_fmt yuv420p -r 30 -an"
n=0; add(){ n=$((n+1)); out=$(printf "seg-ur/%03d.mp4" $n); echo "file '$(basename $out)'" >> seg-ur/list.txt; }
card(){ # png seconds
  add; ffmpeg -v error -y -i $1 -vf "scale=1920:1080,zoompan=z='min(zoom+0.0006,1.06)':d=$(python3 -c "print(int($2*30))"):s=1920x1080:fps=30,fade=in:0:15,fade=out:st=$(python3 -c "print($2-0.5)"):d=0.5" $ENC $out; }
scene(){ # id trim_start [max_len]
  f=$(ls -t raw-ur/$1/*.webm | head -1); add; [ -n "$KEEP" ] && [ -s $out ] && return
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $f); len=$(python3 -c "print(round(min(${3:-999}, $dur-$2-0.6),2))")
  ffmpeg -v error -y -ss $2 -t $len -i $f -vf "fps=30,scale=1920:1080,fade=in:0:9,fade=out:st=$(python3 -c "print($len-0.35)"):d=0.35" $ENC $out; }
phone(){ # id trim_start
  f=$(ls -t raw-ur/$1/*.webm | head -1); add; [ -n "$KEEP" ] && [ -s $out ] && return
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $f); len=$(python3 -c "print(round($dur-$2-0.6,2))")
  ffmpeg -v error -y -loop 1 -i cards-ur/phonebg.png -ss $2 -t $len -i $f -filter_complex "[1:v]fps=30,scale=-2:960[p];[0:v][p]overlay=(W-w)/2-380:60,trim=0:$len,setpts=PTS-STARTPTS,fade=in:0:9,fade=out:st=$(python3 -c "print($len-0.35)"):d=0.35" $ENC $out; }
trim(){ grep -A2 "scene $1" run.log | grep TRIM | tail -1 | awk '{print $2}'; }
card cards-ur/00-intro.png 11.5
card cards-ur/ch01.png 3.5; scene 02-signin 2.8
card cards-ur/ch02.png 3.5; scene 04-today 2.8; scene 05-person 2.8; scene 06-dashboard 2.8; scene 07-staff 3.6; scene 08-reports 2.8; scene 09-map 6.3
card cards-ur/ch03.png 3.5; scene 10-places 4.3; scene 11-sched 4.8; scene 12-phones 4.3; scene 13-rules 3.8
card cards-ur/staff1.png 12.0; card cards-ur/staff2.png 10.6; card cards-ur/staff3.png 9.5; card cards-ur/staff4.png 9.5;
scene 15-stops 2.8
card cards-ur/ch04.png 3.5; scene 16-summary 2.8; scene 17-ask 2.8
card cards-ur/ch05.png 3.8; scene 18-chief 2.8
C=$(trim 19-command); scene 19-command $(python3 -c "print(max(0,$C-0.8))")
P=$(trim 20-phone); phone 20-phone $(python3 -c "print(max(0,$P-0.3))")
scene 21-notes 2.8
card cards-ur/99-outro.png 6
ffmpeg -v error -y -f concat -safe 0 -i seg-ur/list.txt -c copy tour-ur-silent.mp4
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 tour-ur-silent.mp4)
ffmpeg -v error -y -i tour-ur-silent.mp4 -i music.wav -filter_complex "[1:a]atrim=0:$D,volume=0.55,afade=t=out:st=$(python3 -c "print($D-5)"):d=5[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 160k -movflags +faststart dcf-feature-tour-ur.mp4
echo "duration $D"
