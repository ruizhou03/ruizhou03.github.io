#!/bin/bash
# 云端造逃跑牌老师数据：bash cloud-gen.sh <批次号 1..99> <造几小时> [进程数=核数]
# 每个进程占一个核。最后一个进程造考卷（每选项 600 局），其余造训练数据（每选项 120 局）。到点自己停。
# 某个进程中途退出（比如被内存杀掉）会在 5 秒后自动拉起来，从断点接着造。同一个批次号再启动 = 续跑，不会重复。
# 要提前停：touch STOP 然后 pkill -f teach-lib/gen.js
set -e
cd "$(dirname "$0")"
N=${1:?批次号}; HOURS=${2:?小时数}; P=${3:-$(nproc)}
STOP_AT=$(node -e "console.log(Date.now()+$HOURS*3600*1000)"); export STOP_AT
ALL=(classic4 classic6 flux4 flux6 roles5 roles9 team4)
mkdir -p escape-teach/logs; rm -f STOP
keep() {   # tag 桌型 种子
  while [ "$(node -e 'console.log(Date.now())')" -lt $(( STOP_AT - 5000 )) ] && [ ! -f STOP ]; do
    node --max-old-space-size=1500 teach-lib/gen.js escape-teach $1 $2 $3 >> escape-teach/logs/gen.out 2>&1 || true
    [ "$(node -e 'console.log(Date.now())')" -lt $(( STOP_AT - 5000 )) ] && [ ! -f STOP ] && { echo "$(date) $1 exited, restarting" >> escape-teach/logs/restarts.txt; sleep 5; }
  done
}
NTR=$(( P > 1 ? P - 1 : 1 ))
for i in $(seq 1 $NTR); do
  rot=""; for j in 0 1 2 3 4 5 6; do rot="$rot,${ALL[$(( (i - 1 + j) % 7 ))]}"; done
  keep cloud$N-$i ${rot#,} $(( 20000000 + N * 1000 + i )) > /dev/null 2>&1 &
done
if [ $P -gt 1 ]; then keep clean-cloud$N $(IFS=,; echo "${ALL[*]}") $(( 20000000 + N * 1000 + 999 )) > /dev/null 2>&1 & fi
disown -a 2>/dev/null || true
echo "started $P processes, stop at $(node -e "console.log(new Date($STOP_AT).toISOString())")"
