#!/bin/bash
# 云端造逃跑牌老师数据：bash cloud-gen.sh <批次号 1..99> <造几小时> [进程数=核数]
# 每个进程占一个核。最后一个进程造考卷（每选项 600 局），其余造训练数据（每选项 120 局）。到点自己停，可用同一个批次号再启动续跑。
set -e
cd "$(dirname "$0")"
N=${1:?批次号}; HOURS=${2:?小时数}; P=${3:-$(nproc)}
STOP_AT=$(node -e "console.log(Date.now()+$HOURS*3600*1000)"); export STOP_AT
ALL=(classic4 classic6 flux4 flux6 roles5 roles9 team4)
mkdir -p escape-teach/logs
NTR=$(( P > 1 ? P - 1 : 1 ))
for i in $(seq 1 $NTR); do
  rot=""; for j in 0 1 2 3 4 5 6; do rot="$rot,${ALL[$(( (i - 1 + j) % 7 ))]}"; done
  nohup node teach-lib/gen.js escape-teach cloud$N-$i ${rot#,} $(( 20000000 + N * 1000 + i )) >> escape-teach/logs/gen.out 2>&1 &
done
if [ $P -gt 1 ]; then nohup node teach-lib/gen.js escape-teach clean-cloud$N $(IFS=,; echo "${ALL[*]}") $(( 20000000 + N * 1000 + 999 )) >> escape-teach/logs/gen.out 2>&1 & fi
echo "started $P processes, stop at $(node -e "console.log(new Date($STOP_AT).toISOString())")"
