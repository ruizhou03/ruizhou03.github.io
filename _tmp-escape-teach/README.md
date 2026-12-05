# _tmp-escape-teach — 云端造「逃跑牌别打早」的老师数据（临时分支，用完删）

这里只有造数据要用的代码：`teach-lib/`（推演和造数据脚本、线上代码拷贝 `live/` = 网站 main 2f6934b6、训练用拷贝 `site/` = live + patch-ai.js，开关全关）和 `escape-teach/head.json`。
不含任何真人对局记录、真人考卷、训练数据。训练和对打在 Mac 上做。

## 启动（要 Node 18+，不用装任何包）

```bash
cd _tmp-escape-teach
node teach-lib/check-same.js 2          # 自检：补丁开关关着时和线上逐局相同（约 15 秒）
bash cloud-gen.sh 1 6                   # 批次号 1、造 6 小时、进程数 = 核数
```

单进程命令（cloud-gen.sh 就是起多个这个）：

```bash
STOP_AT=<毫秒时间戳> node teach-lib/gen.js escape-teach <tag> <桌型,桌型,…> <seed> [每选项推演几局]
```

- `tag` 以 `clean` 开头 = 考卷（每个选项默认 600 局），否则是训练数据（默认 120 局）。
- 桌型：classic4 classic6 flux4 flux6 roles5 roles9 team4，逐局轮换。
- 同一个 tag 再启动 = 从上次最后一局的下一局续跑。进度看 `escape-teach/logs/gen-<tag>.log`（每分钟一行，结束时一行 done）。

## 种子和批次怎么分才不重复

- Mac 上的流程种子在 1 万 – 901 万之间（按批次名算）。
- 云端一律用 `20000000 + 批次号 × 1000 + 进程号`（考卷进程号 999）。**每开一台新机器 / 每晚换一个批次号**（1、2、3…），就不会和 Mac、也不会和别的云端机器重复。
- tag 用 `cloud<批次号>-<进程号>` 和 `clean-cloud<批次号>`，文件名也不会撞。

## 输出格式

`escape-teach/data/<tag>.jsonl`，一行一个局面：
`cfg / mode / n / g（第几局）/ seat / rules`、`opts`（每个选项：`d` 出法、`k` 第几种逃跑牌 0–5 = 甩锅 / 指定甩锅 / 跳过 / 转向 / 抽底 / 洗牌、`t` 对象）、
`famN`（前几个选项是逃跑牌）、`ref`（基准 N = 不打逃跑牌时线上出的那步）、`live`（线上实际选的是第几个）、`want`（线上想不想打逃跑牌）、
`mean`（每个选项的平均名次分）、`se`（相对 N 的配对标准误）、`roll`、`view`（出牌人的完整视角，训练时重算特征用）。

## 怎么合并回 Mac

```bash
bash pack.sh                              # 压成 out/*.jsonl.gz
git add _tmp-escape-teach/out && git commit -m "escape teacher data batch N" && git push origin tmp-escape-teach
```

Mac 上：`git fetch origin tmp-escape-teach`，把 `out/*.jsonl.gz` 解压拼回 `~/zhamao-rl/escape-teach/data/<tag>.jsonl`，
然后 `cd ~/zhamao-rl/escape-teach && SKIP_GEN=1 ./run.sh +2h 7`（不再造数据，直接用全部数据训练 → 线下对比 → 真人考卷 → 对打）。

## 速度参考（Mac 单个大核实测）

约 31 个局面 / 分钟（七种桌轮换；每局只留四成候选局面后会略低）。4 人桌 45–65 个 / 分钟，6 人和 9 人桌 17–28 个 / 分钟。
