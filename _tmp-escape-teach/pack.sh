#!/bin/bash
# 造完后打包：把 escape-teach/data/*.jsonl 压成 out/*.jsonl.gz（每个文件单独压；超过 90MB 的按行切开），再提交推到本分支
set -e
cd "$(dirname "$0")"; mkdir -p out
for f in escape-teach/data/*.jsonl; do b=$(basename $f .jsonl); rm -f out/$b.*; split -l 20000 -d $f out/$b.part; for p in out/$b.part*; do gzip -9 $p; mv $p.gz out/$b.${p##*.part}.jsonl.gz; done; done
ls -la out; cat escape-teach/logs/gen-*.log | grep done > out/done-lines.txt || true
