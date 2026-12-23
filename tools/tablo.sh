#!/bin/sh
# Görüntüleri tek sayfada birleştirir: tools/tablo.sh cikti.jpg sutun a.png b.png ...
o=$1; c=$2; shift 2; n=$#; r=$(( (n + c - 1) / c )); a=""; f=""; i=0
for p in "$@"; do a="$a -i $p"; f="$f[$i:v]scale=960:-2[v$i];"; l="$l[v$i]"; i=$((i+1)); done
[ $n -eq 1 ] && { ffmpeg -y -loglevel error -i $1 -vf scale=1600:-2 -q:v 3 $o; exit; }
g=""; i=0; while [ $i -lt $n ]; do x=$((i % c)); y=$((i / c)); X=0; [ $x -gt 0 ] && X=$((x*960)); Y=0; [ $y -gt 0 ] && Y="$((y*540))"; g="$g${g:+|}${X}_${Y}"; i=$((i+1)); done
ffmpeg -y -loglevel error $a -filter_complex "$f${l}xstack=inputs=$n:layout=$g:fill=black" -frames:v 1 -q:v 3 $o
