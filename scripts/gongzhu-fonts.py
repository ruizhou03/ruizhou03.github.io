#!/usr/bin/env python3
"""拱猪网页版自带字体（2026-12-06 用户：牌桌上的字也要像牌面一样固定，不随各人手机的系统字体变）。

照 scripts/zhamao-fonts.py / guandan-fonts.py 的做法，把思源宋体（Noto Serif SC，SIL OFL）常规 / 粗体
截成拱猪页面真用到的字，放在自己站上：
  assets/fonts/gongzhu/gz-serif-400.woff2 / gz-serif-700.woff2
  assets/fonts/gongzhu/charset.txt     这次截了哪些字（tests/gongzhu-fonts.test.js 拿它查漏字）
数字用小咪那份 zm-num-700.woff2（Gelasio 粗体，Georgia 的开源替身；只含 ASCII，不随用字变）。
正文里的数字和 + − ± × % , . : / 换成 Tinos（照 Times New Roman 做的开源字体，scripts/fonts/tinos-num-*.woff2）的字形，
2026-12-29 用户嫌宋体数字不好看；放大 6% 好和汉字一般高。牌面、GZ Num 的大数字、图标上的数字不动。只重做这一步：--digits
行框不动（不像掼蛋那样改上下伸）：手机上原来用的就是 CDN 的思源宋体，行框一样，排版才不会挪。

**拱猪里加了新字（改按钮、加提示、加教程台词……）要重跑本脚本**，否则新字会退回系统字体：
  python3 scripts/gongzhu-fonts.py <原始字体目录>
目录里要有 NotoSerifSC-Regular.(otf|ttf) 与 NotoSerifSC-Bold.(otf|ttf)，
或 npm 包 @expo-google-fonts/noto-serif-sc 里的 NotoSerifSC_400Regular.ttf / NotoSerifSC_700Bold.ttf
（cd /tmp && npm pack @expo-google-fonts/noto-serif-sc && tar xzf expo-*.tgz，然后把 /tmp/package 当目录传进来）。
只重写网址上的版本号：python3 scripts/gongzhu-fonts.py --stamp
只重做主菜单小字体（改了主菜单上的字）：python3 scripts/gongzhu-fonts.py --cover
主菜单小字体（2026-12-13）：gz-cover-400 / 700.woff2 只含 COVER_TEXT 里的字（十来 KB），?gzfast=1 时开页只下它，
完整字体等主菜单出来后在后台下（见 toolbox/gongzhu/index.html 开头）。从上面截好的完整字体里再截一次，不需要原始字体
依赖：pip install fonttools brotli
"""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets/fonts/gongzhu')
# 字表来源：拱猪网页上会显示的所有代码（去掉注释）。和 tests/gongzhu-fonts.test.js 里的 SOURCES 保持一致
SOURCES_DIRS = [('assets/js/games', r'^gongzhu.*\.js$'), ('assets/css', r'^gongzhu.*\.css$')]
SOURCES = ['toolbox/gongzhu/index.html', 'assets/js/games-shell/identity.js', 'assets/js/games/games-fx.js',
           '_includes/auth.html', 'assets/js/auth/auth.js',  # 账号登录弹层（2026-12-17 起拱猪页面会加载）
           # 有新版时在主页面换上、安卓返回键（目前不显示文字，防以后加）
           'assets/js/games-shell/game-fresh.js', 'assets/js/games-shell/back-key.js']
# games-shell/name-font.js 别加进来：里面那几千个字是玩家名字补字用的清单，不是界面文字
EXTRA = '×·—–…「」『』（）：；，。！？、“”‘’《》【】～✦★☆♥❤←→↑↓✓✗①②③④⑤⑥⑦⑧⑨'


def strip_comments(s):
    s = re.sub(r'/\*[\s\S]*?\*/', '', s)
    s = re.sub(r'<!--[\s\S]*?-->', '', s)
    return re.sub(r'(^|[^:\'"\\])//.*$', r'\1', s, flags=re.M)


def source_files():
    files = []
    for d, pat in SOURCES_DIRS:
        files += sorted(os.path.join(d, f) for f in os.listdir(os.path.join(ROOT, d)) if re.match(pat, f))
    return files + [f for f in SOURCES if os.path.exists(os.path.join(ROOT, f))]


def charset():
    cs = set(chr(c) for c in range(32, 127)) | set(EXTRA)
    for f in source_files():
        with open(os.path.join(ROOT, f), encoding='utf-8') as fh:
            cs |= {ch for ch in strip_comments(fh.read()) if ord(ch) > 127 and not ch.isspace()}
    return ''.join(sorted(cs))


def find_src(src, weight, name):
    for cand in ('NotoSerifSC-%s.otf' % name, 'NotoSerifSC-%s.ttf' % name, 'NotoSerifSC_%s%s.ttf' % (weight, name)):
        for dirpath, _, files in os.walk(src):
            if cand in files:
                return os.path.join(dirpath, cand)
    sys.exit('找不到 %s 粗细的思源宋体（%s）' % (weight, src))


# 版本号：站点的 service worker 对静态资源是「先给缓存、后台再更新」，字体网址不变的话补了新字后第一次打开拿到的还是旧字体。
# 所以网址带上文件内容的哈希，字体一变网址就变
STAMP_FILES = ['assets/css/gongzhu.css', 'toolbox/gongzhu/index.html']
# 主菜单（含加载页、联机二级菜单、「接着打第 N 局」「回到房间」、加载慢的提示）上会出现的字；数字主要用 GZ Num，这里也带上
COVER_TEXT = ' 0123456789,./' + '单机联机创建房间加入返回新手教程设置会员中心百宝奇巧或观战商店接着打第局回到拱猪网络有点慢，还在加载请稍等…重新已经散了‹·正准备牌桌任务兑换码号切账其他管理完成移除签退出经典组队'
COVER_NAMES = ('gz-cover-400.woff2', 'gz-cover-700.woff2')


def cover_text():
    return ''.join(sorted(set(COVER_TEXT)))


def unicode_range(text):
    cps = sorted(ord(c) for c in text)
    out, i = [], 0
    while i < len(cps):
        j = i
        while j + 1 < len(cps) and cps[j + 1] == cps[j] + 1:
            j += 1
        out.append('U+%X' % cps[i] if i == j else 'U+%X-%X' % (cps[i], cps[j]))
        i = j + 1
    return ','.join(out)


NUM_CHARS = '0123456789+−±×%,.:/'
NUM_SCALE = 1.06


def times_digits():
    """把截好的 gz-serif 里的数字换成 Tinos 的字形（重复跑结果一样）"""
    from fontTools.misc.transform import Transform
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    from fontTools.ttLib import TTFont
    for w in ('400', '700'):
        path = os.path.join(OUT, 'gz-serif-%s.woff2' % w)
        font = TTFont(path, recalcTimestamp=False)
        num = TTFont(os.path.join(ROOT, 'scripts/fonts/tinos-num-%s.woff2' % w))
        dst, src, glyphs = font.getBestCmap(), num.getBestCmap(), num.getGlyphSet()
        k = NUM_SCALE * font['head'].unitsPerEm / num['head'].unitsPerEm
        for ch in NUM_CHARS:
            g, name = glyphs[src[ord(ch)]], dst[ord(ch)]
            pen = TTGlyphPen(None)
            g.draw(TransformPen(pen, Transform(k, 0, 0, k, 0, 0)))
            glyph = pen.glyph()
            font['glyf'][name] = glyph
            glyph.recalcBounds(font['glyf'])
            font['hmtx'][name] = (round(g.width * k), getattr(glyph, 'xMin', 0))
        font.flavor = 'woff2'
        font.save(path)


def make_cover():
    txt = os.path.join(OUT, '.cover.txt')
    with open(txt, 'w', encoding='utf-8') as fh:
        fh.write(cover_text())
    for w in ('400', '700'):
        subprocess.check_call([sys.executable, '-m', 'fontTools.subset', os.path.join(OUT, 'gz-serif-%s.woff2' % w),
                               '--text-file=' + txt, '--layout-features=', '--flavor=woff2', '--no-hinting', '--desubroutinize',
                               '--name-IDs=', '--output-file=' + os.path.join(OUT, 'gz-cover-%s.woff2' % w)])
    os.remove(txt)


def stamp():
    for f in STAMP_FILES:
        p = os.path.join(ROOT, f)
        with open(p, encoding='utf-8') as fh:
            s = fh.read()
        for name in ('gz-serif-400.woff2', 'gz-serif-700.woff2') + COVER_NAMES:
            if not os.path.exists(os.path.join(OUT, name)):
                continue
            with open(os.path.join(OUT, name), 'rb') as fh:
                h = hashlib.sha1(fh.read()).hexdigest()[:10]
            s = re.sub(re.escape('/assets/fonts/gongzhu/' + name) + r'(\?v=[0-9a-f]+)?', '/assets/fonts/gongzhu/' + name + '?v=' + h, s)
        s = re.sub(r"var RANGE = '[^']*';   /\*cover-range\*/", "var RANGE = '" + unicode_range(cover_text()) + "';   /*cover-range*/", s)
        with open(p, 'w', encoding='utf-8') as fh:
            fh.write(s)


def main():
    if '--stamp' in sys.argv:
        stamp(); return
    if '--digits' in sys.argv:
        times_digits(); make_cover(); stamp(); return
    if '--cover' in sys.argv:
        make_cover(); stamp(); return
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = sys.argv[1]
    os.makedirs(OUT, exist_ok=True)
    text = charset()
    cs_path = os.path.join(OUT, 'charset.txt')
    with open(cs_path, 'w', encoding='utf-8') as fh:
        fh.write(text)
    common = ['--flavor=woff2', '--no-hinting', '--desubroutinize', '--name-IDs=*']
    for w, name in (('400', 'Regular'), ('700', 'Bold')):
        subprocess.check_call([sys.executable, '-m', 'fontTools.subset', find_src(src, w, name),
                               '--text-file=' + cs_path, '--layout-features=', '--output-file=' + os.path.join(OUT, 'gz-serif-%s.woff2' % w)] + common)
    times_digits()
    make_cover()
    stamp()
    sizes = ', '.join('%s %d KB' % (f, os.path.getsize(os.path.join(OUT, f)) // 1024) for f in sorted(os.listdir(OUT)) if f.endswith('.woff2'))
    print('✓ 字表 %d 个字符；%s' % (len(text), sizes))


if __name__ == '__main__':
    main()
