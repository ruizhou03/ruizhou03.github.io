#!/bin/bash
# 通宵接力：阶段一 leaf.js（7 桌各 1 进程，S1 分钟）→ 阶段二 arena.js（stage2.txt 每行一格，各 1 进程，S2 分钟）。
# 用法：cd ~/zhamao-rl/gz-plan && nohup caffeinate -is ./night.sh > logs/night.out 2>&1 &
# 停：touch STOP（阶段之间检查）或 pkill -f gz-plan
cd "$(dirname "$0")"; mkdir -p out logs
S1=${S1:-150}; S2=${S2:-420}
log() { echo "$(date '+%m-%d %H:%M') $*" >> logs/night.log; }
log "stage1 start S1=$S1"
node leaf.js classic 4 101 $S1 out/leaf-c4x.jsonl '{"swap":true}' 2>>logs/s1.err &
node leaf.js classic 6 202 $S1 out/leaf-c6x.jsonl '{"swap":true}' 2>>logs/s1.err &
node leaf.js flux 4 303 $S1 out/leaf-f4.jsonl 2>>logs/s1.err &
node leaf.js flux 6 404 $S1 out/leaf-f6.jsonl 2>>logs/s1.err &
node leaf.js roles 5 505 $S1 out/leaf-r5.jsonl 2>>logs/s1.err &
node leaf.js roles 9 606 $S1 out/leaf-r9.jsonl 2>>logs/s1.err &
node leaf.js team 4 707 $S1 out/leaf-t4x.jsonl '{"swap":true}' 2>>logs/s1.err &
wait
log "stage1 done $(wc -l out/leaf-*.jsonl | tail -1)"
[ -f STOP ] && { log "STOP found"; exit 0; }
log "stage2 start S2=$S2"
i=0
while read -r name mode n k m d an gap rules; do
  [ -z "$name" ] && continue; case "$name" in \#*) continue;; esac
  i=$((i+1))
  node arena.js $mode $n $((9000+i*1000003)) $S2 out/arena-$name.jsonl $k $m $d $an $gap "${rules:-{\}}" 2>>logs/s2-$name.err &
done < stage2.txt
wait
log "stage2 done"
log "ALL DONE"
