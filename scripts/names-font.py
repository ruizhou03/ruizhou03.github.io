#!/usr/bin/env python3
"""玩家自己起的名字、打的字用的字体（拱猪、百变小咪共用；2026-12-27 刁钻测试）

两个游戏自带的字体（scripts/gongzhu-fonts.py、zhamao-fonts.py）只有游戏里写到的一千来个字。名字里别的字原来要去国外的
jsdelivr 下思源宋体，国内常常下不来；安卓手机自己又没有宋体，于是一个名字里一半宋体一半黑体。
这里把《通用规范汉字表》8105 字 + GB2312 里那两份都没有的字，按常用程度切成小份放在自己站上：
  assets/fonts/names/charset.txt        一行一份：开头 '*' 两个游戏都缺、'G' 只有拱猪缺、'Z' 只有百变小咪缺，后面是这一份的字
  assets/fonts/names/<行号>-400 / 700.woff2   每份约 20 KB，页面上出现了里面的字，浏览器才去下
  assets/js/games-shell/name-font.js    把这些小份登记进 'GZ Serif' / 'ZM Serif'（MAP 那一段由本脚本写）
两个游戏加了新字不用重跑本脚本（最多多下一小份）。要重跑：
  python3 scripts/names-font.py <原始字体目录>              照 charset.txt 重做字体（目录同 gongzhu-fonts.py）
  python3 scripts/names-font.py <原始字体目录> <字表目录>    连 charset.txt 一起重排（目录里放解包的 npm 包 togscc、subtlex-ch-chr）
依赖：pip install fonttools brotli
"""
import glob
import hashlib
import importlib.util
import json
import os
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets/fonts/names')
LIST = os.path.join(OUT, 'charset.txt')
JS = os.path.join(ROOT, 'assets/js/games-shell/name-font.js')
EACH = 120
# 名字里常见、不在字表里的：假名和几个装饰用的字
KANA = ''.join(chr(c) for c in [*range(0x3041, 0x3097), *range(0x30a1, 0x30fb)]) + '々〆ーゞヽ丶丿灬彡乄巛亻氵'


def read(p):
    with open(p, encoding='utf-8') as fh:
        return fh.read()


def make_list(src, have):
    togscc = re.search(r'var characters = (\[.*?\]);', read(glob.glob(src + '/**/dist/characters.js', recursive=True)[0]), re.S)[1]
    freq = json.loads(read(glob.glob(src + '/**/SUBTLEX-CH-CHR.json', recursive=True)[0]))
    rank = {r['Character']: i for i, r in enumerate(freq['data'])}
    want = json.loads(togscc)
    for a in range(0xb0, 0xf8):
        want += [ch for b in range(0xa1, 0xff) for ch in bytes([a, b]).decode('gb2312', 'ignore')]
    want = [c for c in dict.fromkeys(want) if c in have]
    want.sort(key=lambda c: rank.get(c, 10 ** 6))   # 排序是稳的：没有频率的照字表顺序（一级、二级、三级）
    gz, zm = (set(read(os.path.join(ROOT, 'assets/fonts', d, 'charset.txt'))) for d in ('gongzhu', 'zhamao'))
    out = []
    for tag, cs in (('*', [c for c in want if c not in gz and c not in zm]),
                    ('G', [c for c in want if c not in gz and c in zm]), ('Z', [c for c in want if c in gz and c not in zm]),
                    ('*', [c for c in dict.fromkeys(KANA) if c in have and c not in gz and c not in zm and c not in want])):
        out += [tag + ''.join(cs[i:i + EACH]) for i in range(0, len(cs), EACH)]
    return out


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    spec = importlib.util.spec_from_file_location('gzf', os.path.join(ROOT, 'scripts/gongzhu-fonts.py'))
    gzf = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(gzf)
    fonts = [(w, gzf.find_src(sys.argv[1], w, name)) for w, name in (('400', 'Regular'), ('700', 'Bold'))]
    os.makedirs(OUT, exist_ok=True)
    if len(sys.argv) > 2:
        lines = make_list(sys.argv[2], {chr(c) for c in TTFont(fonts[1][1], lazy=True).getBestCmap()})
        with open(LIST, 'w', encoding='utf-8') as fh:
            fh.write('\n'.join(lines) + '\n')
    lines = read(LIST).split('\n')[:-1]
    for p in glob.glob(OUT + '/*.woff2'):
        os.remove(p)
    total = 0
    for w, src in fonts:
        opt = subset.Options(flavor='woff2', hinting=False, layout_features=[], name_IDs=[0, 13, 14], notdef_outline=True)   # 0、13、14 = 版权和授权说明（SIL OFL 要求带着）
        for i, line in enumerate(lines):
            f = subset.load_font(src, opt)
            s = subset.Subsetter(opt)
            s.populate(text=line[1:])
            s.subset(f)
            p = os.path.join(OUT, '%d-%s.woff2' % (i, w))
            subset.save_font(f, p, opt)
            total += os.path.getsize(p)
    h = hashlib.sha1()
    for p in sorted(glob.glob(OUT + '/*.woff2')):
        with open(p, 'rb') as fh:
            h.update(fh.read())
    js = re.sub(r"var VER = '[^']*', MAP = '[^']*';", lambda _: "var VER = '%s', MAP = '%s';" % (h.hexdigest()[:10], '|'.join(lines)), read(JS))
    with open(JS, 'w', encoding='utf-8') as fh:
        fh.write(js)
    print('✓ %d 份、%d 个字，两种粗细共 %d KB' % (len(lines), sum(len(x) - 1 for x in lines), total // 1024))


if __name__ == '__main__':
    main()
