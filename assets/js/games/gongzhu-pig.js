/* 拱猪 · 标准猪（2026-12-22 用户：弹窗、牌桌、图标里的猪长得不一样，要往一个方向统一；选了「三批都做，先看预览」）
 * 方案文档：https://claude.ai/artifact/Bs4WKVNQ7L1rzdEZrKVPJP
 *
 * 全游戏只有一只猪 = 桌面图标 / ♠Q 上坏笑带角那只（gongzhu.js pigNew，它不改）。以后哪里要用猪都从这里拿，只挑表情和道具，不要自己另画。
 *  · 永远在的三样：小红角、圆耳朵、额头黑桃。猪不描边、靠明暗出体积；道具用墨线（#1d1b18）；奶白边只在扔到牌桌上时有
 *  · head(mood)  大脸（140×122 格，不带外层 svg，画法在 gongzhu.js pigHead）：awake 坏笑 / happy 开心 / sad 发愁 / sleep、doze 打盹 / wink 得意 / hmm 疑惑
 *  · small(mood) 小脸：40 像素以下用，轮廓一样、五官加粗；small('calm', GREY) = 游客那只灰的
 *  · body(parts, mood) 小全身（送猪那只，零件在 gongzhu-social.js pigParts）：去掉深粉描边，换成和大脸一样的明暗、深色蹄子；mood = 'hmm' 疑惑 / 'sleep' 打盹
 *  · save / lock / phone 三张弹窗头图；vip / vipDays 会员标识；商店「金猪头」牌背（html.gzpg 下覆盖 .gzk-p）
 * 渐变要 id，藏着的 svg 里定义的渐变别处借不到 → 每次取都给一套新 id，别把取出来的字符串存着到处用。
 *
 * 预览：?gzpigs=b 打开（只记在这个标签页，关掉就没了），?gzpigs=0 关。index.html 里开了才加载这个文件，没加载时各处照旧 */
(function (root) {
  'use strict';
  let seq = 0;
  const L='#3a2420',N='#8e3348',K='#1d1b18';
  const SP='M70 26c5 5 10 8.5 10 13 0 3.4-3.2 5.2-6 3.8-1-.5-1.8-1.3-2.4-2.4L73 46h-6l1.4-5.6c-.6 1.1-1.4 1.9-2.4 2.4-2.8 1.4-6-.4-6-3.8 0-4.5 5-8 10-13Z';
  const EARS='M23 56Q4 40 12 24Q30 18 42 34ZM117 56Q136 40 128 24Q110 18 98 34Z', EARIN='M25 51Q10 40 16 28Q29 24 38 35ZM115 51Q130 40 124 28Q111 24 102 35Z';
  const HORN='M46 34C39 22 40 11 49 6c-2 10 2 18 9 22ZM94 34c7-12 6-23-3-28 2 10-2 18-9 22Z';
  const PINK={skin:'#f2a6b3',ear:'#e48a9c',earin:'#c96a80',horn:'#a32c25',snout:'#e58799',nose:N,line:L,spade:'#231a20',iris:'#b4392c',white:'#fff',tooth:'#fffaf3'};
  const GREY={skin:'#d3ccbf',ear:'#bdb4a5',earin:'#a59b8b',horn:'#9b9182',snout:'#bfb6a7',nose:'#6d6559',line:'#5d564b',spade:'#5d564b',iris:'#6d6559',white:'#f7f4ee',tooth:'#f7f4ee'};
  const eyeW=(x,ix,iy)=>'<ellipse cx="'+x+'" cy="62" rx="9" ry="6.4" fill="#fff"/><circle cx="'+ix+'" cy="'+iy+'" r="3.9" fill="#b4392c"/><circle cx="'+ix+'" cy="'+iy+'" r="1.5" fill="#3a0d0d"/><circle cx="'+(ix+1.3)+'" cy="'+(iy-1.5)+'" r="1.1" fill="#fff"/>';
  const ln=(w)=>'style="stroke:'+L+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"';
  const MOOD={
   wink:{eyes:eyeW(52,54.5,62.6)+'<path d="M38 47 61 56" '+ln(5.5)+'/><path d="M79 64q9-9 18 0" fill="none" '+ln(4.4)+'/><path d="M80 52q9-6 19-4" fill="none" '+ln(4.6)+'/>',mouth:'<path d="M50 101q22 14 44-6" fill="none" '+ln(3.8)+'/><path d="m80 104.4 4 8 3.2-11Z" fill="#fffaf3" '+ln(1.3)+'/>'},
   hmm:{eyes:eyeW(52,54,59.6)+eyeW(88,90,59.6)+'<path d="M40 53 60 52" '+ln(4.8)+'/><path d="M80 47q9-7 20-3" fill="none" '+ln(4.8)+'/>',mouth:'<path d="M58 106q6-5 12-1.500t12-2.500" fill="none" '+ln(3.6)+'/>'}
  };

  // 大脸 = gongzhu.js 的 pigHead（多认 MOOD 里这两种表情）；只能在游戏代码加载完以后取
  const head = (mood) => (root.GZ_PIG ? root.GZ_PIG(mood) : '');

  // 小号脸：≤ 40px 用。轮廓和大脸一模一样，五官减到五件：眉、眼、黑桃、鼻、嘴（带牙），都加粗
  function small(mood='awake',c=PINK){
   const st=(w)=>'stroke="'+c.line+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"';
   const eyes=mood==='sleep'?'<path d="M41 62q10 8 20 0M79 62q10 8 20 0" fill="none" '+st(5.5)+'/>'
    :mood==='happy'?'<path d="M41 66q10-11 20 0M79 66q10-11 20 0" fill="none" '+st(5.8)+'/>'
    :mood==='calm'?'<ellipse cx="51" cy="62" rx="6" ry="7" fill="'+c.line+'"/><ellipse cx="89" cy="62" rx="6" ry="7" fill="'+c.line+'"/><circle cx="53.4" cy="59.4" r="2.3" fill="#fff"/><circle cx="91.4" cy="59.4" r="2.3" fill="#fff"/>'
    :'<ellipse cx="51" cy="64" rx="11" ry="7.6" fill="'+c.white+'"/><ellipse cx="89" cy="64" rx="11" ry="7.6" fill="'+c.white+'"/><circle cx="54" cy="64.6" r="5.2" fill="'+c.iris+'"/><circle cx="86" cy="64.6" r="5.2" fill="'+c.iris+'"/><path d="M36 47 62 58M104 47 78 58" '+st(8)+'/>';
   const mouth=mood==='awake'?'<path d="M50 104q22 9 41-6" fill="none" '+st(5)+'/><path d="m78 104.5 5.4 10 4.2-13.4Z" fill="'+c.tooth+'" '+st(2)+'/>'
    :mood==='happy'?'<path d="M52 102q18 14 36 0" fill="'+c.nose+'" '+st(4.6)+'/>':'<path d="M62 106q8 4.6 16 0" fill="none" '+st(4.6)+'/>';
   return '<path d="'+EARS+'" fill="'+c.ear+'"/><path d="'+EARIN+'" fill="'+c.earin+'"/><ellipse cx="70" cy="70" rx="53" ry="47" fill="'+c.skin+'"/><path d="'+HORN+'" fill="'+c.horn+'"/>'+eyes+
    '<g transform="translate(70 37) scale(1.12) translate(-70 -36.5)"><path d="'+SP+'" fill="'+c.spade+'"/></g><ellipse cx="70" cy="85" rx="22.5" ry="15" fill="'+c.snout+'"/><ellipse cx="61.6" cy="85" rx="4.2" ry="6.2" fill="'+c.nose+'"/><ellipse cx="78.4" cy="85" rx="4.2" ry="6.2" fill="'+c.nose+'"/>'+mouth;
  }

  // 单色剪影脸（金猪头牌背之类）：一色 + 镂空五官。hole = 底色
  function mono(c,hole){return '<g fill="'+c+'"><path d="'+EARS+'"/><ellipse cx="70" cy="70" rx="53" ry="47"/></g><path d="'+HORN+'" fill="'+c+'" stroke="'+hole+'" stroke-width="3"/>'+
   '<path d="'+EARIN+'" fill="'+hole+'" opacity=".55"/><path d="M36 48 60 58.5M104 48 80 58.5" stroke="'+hole+'" stroke-width="6" stroke-linecap="round"/><path d="M42 61q9 8 19 3ZM98 61q-9 8-19 3Z" fill="'+hole+'"/>'+
   '<path d="'+SP+'" fill="'+hole+'"/><ellipse cx="70" cy="85" rx="22" ry="14.6" fill="none" stroke="'+hole+'" stroke-width="4"/><ellipse cx="62" cy="85" rx="3.6" ry="5.4" fill="'+hole+'"/><ellipse cx="78" cy="85" rx="3.6" ry="5.4" fill="'+hole+'"/><path d="M52 105q20 8 38-5" stroke="'+hole+'" stroke-width="4" fill="none" stroke-linecap="round"/><path d="m79 105 4 8 3.4-11Z" fill="'+hole+'"/>';}

  // 小全身的疑惑：眼往上看、眉一高一低、嘴抿成波浪
  const HMM=(()=>{const e=(x)=>'<ellipse cx="'+x+'" cy="28.5" rx="2.7" ry="2.3" fill="#fff"/>',i=(x)=>'<circle cx="'+x+'" cy="27.7" r="1.35" fill="#b4392c"/><circle cx="'+x+'" cy="27.7" r=".6" fill="#3a0d0d"/><circle cx="'+(x+.5)+'" cy="27.2" r=".42" fill="#fff"/>',
   l=(d,w)=>'<path d="'+d+'" fill="none" stroke="'+L+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';
   return '<g class="gzp-eye">'+e(41.6)+e(49.6)+i(42)+i(50)+'</g><g class="gzp-eye" style="animation:none">'+l('M39 25.500 43.600 25.200',1.4)+l('M47.500 23.700Q50 21.900 52.900 23.300',1.4)+l('M42.700 36.900q1.500-1.300 3-.4t3.200-.5',1)+'</g>';})();
  // 小全身的打盹：眼睛闭成两道弯
  const NAP='<g class="gzp-eye" style="animation:none"><path d="M39.400 28q2.200 1.900 4.400 0M47.400 28q2.200 1.900 4.400 0" fill="none" stroke="'+L+'" stroke-width="1.4" stroke-linecap="round"/><path d="M44.200 36.700q1.400.9 2.800 0" fill="none" stroke="'+L+'" stroke-width="1" stroke-linecap="round"/></g>';
  // 小全身：今天定稿的送猪那只，比例不动；去掉深粉描边，换成和大脸一样的明暗
  function body(orig,mood){const n='u'+(++seq);
   if(mood)orig=orig.replace(/<g class="gzp-eye">.*?<\/g><g class="gzp-eye" style="animation:none">.*?<\/g>/,mood==='sleep'?NAP:HMM);
   let s=orig.replace(/ stroke="#e0849a" stroke-width="1\.[34]" stroke-linejoin="round"/g,'').replace(/ stroke="#d97a90" stroke-width="1" stroke-linejoin="round"/,'');
   s=s.replace(/(<path d="M12 39\.6[^"]*" fill=)"#f2a6b3"/,'$1"url(#bB'+n+')"').replace(/(<ellipse cx="45" cy="29\.6"[^>]*fill=)"#f2a6b3"/,'$1"url(#bS'+n+')"').replace(/(<ellipse cx="45\.6" cy="32\.5"[^>]*fill=)"#ea8fa2"/,'$1"url(#bN'+n+')"');
   s=s.replace(/fill="#a32c25"/g,'fill="url(#bH'+n+')"');
   const near=/(<rect [^>]*rx="2\.45" fill=)"#f2a6b3"/g,far=/(<rect [^>]*rx="2\.45" fill=)"#d97a90"/g;s=s.replace(near,'$1"url(#bL'+n+')"').replace(far,'$1"url(#bF'+n+')"');
   const lg=(id,a)=>'<linearGradient id="'+id+n+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset=".68" stop-color="'+a+'"/><stop offset=".68" stop-color="#c96a80"/><stop offset="1" stop-color="#c96a80"/></linearGradient>';
   return '<defs>'+lg('bL','#ee9cad')+lg('bF','#dd8296')+'<radialGradient id="bB'+n+'" cx=".5" cy=".28" r=".8"><stop offset="0" stop-color="#fbc6cf"/><stop offset=".62" stop-color="#f2a6b3"/><stop offset="1" stop-color="#e0849a"/></radialGradient>'+
   '<radialGradient id="bS'+n+'" cx=".45" cy=".3" r=".78"><stop offset="0" stop-color="#fdd2d9"/><stop offset=".62" stop-color="#f5afbb"/><stop offset="1" stop-color="#e48a9c"/></radialGradient>'+
   '<radialGradient id="bN'+n+'" cx=".45" cy=".3" r=".8"><stop offset="0" stop-color="#f3a0ae"/><stop offset="1" stop-color="#d9738a"/></radialGradient>'+
   '<linearGradient id="bH'+n+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d0453a"/><stop offset="1" stop-color="#7a1e1a"/></linearGradient></defs>'+s;}
  const star=(x,y,r)=>'<path d="M'+x+' '+(y-r)+'Q'+x+' '+y+' '+(x+r)+' '+y+'Q'+x+' '+y+' '+x+' '+(y+r)+'Q'+x+' '+y+' '+(x-r)+' '+y+'Q'+x+' '+y+' '+x+' '+(y-r)+'Z" fill="#e9c66e"/>';
  const hoof=(x,y)=>'<g transform="translate('+x+' '+y+')"><ellipse rx="11" ry="8" fill="#ee9cad"/><path d="M-11 1a11 8 0 0 0 22 0Z" fill="#c96a80"/><path d="M0 1v7" stroke="#a9546a" stroke-width="1.4" stroke-linecap="round"/></g>';
  const shadow='<ellipse cx="100" cy="178" rx="66" ry="6" fill="'+K+'" opacity=".1"/>';
  const check=(x,y,r)=>'<g transform="translate('+x+' '+y+') scale('+(r/17)+')"><circle r="17" fill="#3f7a52" stroke="'+K+'" stroke-width="2.6"/><path d="M-9 0l6.500 6.500 12-13" fill="none" stroke="#fffdf8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>';
  const top = (m) => '<g transform="translate(37 0) scale(.9)">' + head(m) + '</g>';
  // 金币（同 me-pv coinAt）；.gzrd-big = 「收下」后金币雨的起点
  const coin=(x,y,d,big)=>'<g'+(big?' class="gzrd-big"':'')+' transform="translate('+x+' '+y+') scale('+(d/32)+')"><circle cx="16" cy="16" r="14.5" fill="#e9c66e" stroke="#a9802f" stroke-width="1.6"/><circle cx="16" cy="16" r="10.8" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/><ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/></g>';
  const art=(cls,h)=>'<svg class="gzart-svg'+(cls?' '+cls:'')+'" viewBox="0 0 200 186" aria-hidden="true">'+shadow+h+'</svg>';

  // 进度回来了：猪抱着自己的一手牌（♥ ♠ ♦），右上绿勾。三张牌同一个牌面：大小、花色的位置和大小都一样，只是转了角度（2026-12-22 用户）
  function save(cls){
   const card=(r,suit)=>'<g transform="rotate('+r+' 100 200)"><rect x="79" y="106" width="42" height="60" rx="6.5" fill="#fffdf8" stroke="'+K+'" stroke-width="2.6"/><g transform="translate(100 129)">'+suit+'</g></g>';
   const heart='<path transform="scale(1.05)" d="M0 10C-8 4-10-.5-10-4A5.2 5.2 0 0 1 0-6 5.2 5.2 0 0 1 10-4C10-.5 8 4 0 10Z" fill="#b4392c"/>',dia='<path d="M0-12.4 9.4 0 0 12.4-9.4 0Z" fill="#b4392c"/>',
    sp='<path transform="scale(1.05) translate(-70 -36)" d="'+SP+'" fill="'+K+'"/>';
   return art(cls,top('happy')+card(-30,heart)+card(30,dia)+card(0,sp)+hoof(42,158)+hoof(158,158)+check(166,86,16)+star(28,70,8)+star(180,40,6)+star(22,112,5));
  }

  // 设好密码：猪抱着一把大金锁，锁孔 = 猪鼻子，动画 class 沿用 id-pv.css（「设置密码」那张用回原来的粉色小猪锁，2026-12-22 用户：更可爱）
  function lock(){
   const arch=(c,w)=>'<path d="M83 130V117a17 17 0 0 1 34 0v13" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round"/>',hole=(x)=>'<ellipse cx="'+x+'" cy="150" rx="2.8" ry="4.3" fill="#7c5a1c"/>';
   return art('gzid-ok-pw',top('happy')+'<g class="gzid-shackle">'+arch(K,12)+arch('#f0d68c',7.5)+'</g>'+
    '<g class="gzid-body"><rect x="60" y="123" width="80" height="51" rx="13" fill="#e9c66e" stroke="'+K+'" stroke-width="2.8"/><path d="M70 130.5h60" stroke="#f7e2a6" stroke-width="3" stroke-linecap="round"/>'+
    '<ellipse cx="100" cy="150" rx="17" ry="11.5" fill="#d6a443" stroke="#a9802f" stroke-width="2"/>'+hole(93.6)+hole(106.4)+'</g>'+hoof(57,147)+hoof(143,147)+
    '<g class="gzid-check">'+check(158,110,15)+'</g>'+coin(8,142,32,1)+coin(30,154,22)+star(26,64,8)+star(178,60,7)+star(20,110,5));
  }

  // 放桌面：手机桌面一排排图标，正中间蹦上来的就是真的那个图标
  function phone(){
   const id='pgp'+(++seq),ic=(x,y,c)=>'<rect x="'+x+'" y="'+y+'" width="24" height="24" rx="6.5" fill="'+c+'"/>',row=(y,a,b)=>ic(64,y,a)+ic(88,y,b)+ic(112,y,a),box='x="78" y="52" width="44" height="44"';
   return art('gzid-ok-home','<rect x="52" y="6" width="96" height="172" rx="18" fill="#fffdf8" stroke="'+K+'" stroke-width="2.6"/><rect x="60" y="20" width="80" height="146" rx="8" fill="#f2ebdc"/><rect x="86" y="11" width="28" height="5" rx="2.5" fill="'+K+'"/>'+
    row(24,'#d9cfbd','#e3d9c6')+row(112,'#d9cfbd','#e3d9c6')+'<rect x="64" y="142" width="72" height="18" rx="8" fill="#e3d9c6"/>'+
    '<g class="gzid-app"><clipPath id="'+id+'"><rect '+box+' rx="12"/></clipPath><image href="/assets/icons/gongzhu-icon-192.png?v=5" '+box+' clip-path="url(#'+id+')"/><rect '+box+' rx="12" fill="none" stroke="'+K+'" stroke-width="2"/></g><text x="100" y="107" text-anchor="middle" font-size="9.5" font-weight="700" fill="'+K+'" class="gzid-applabel">拱猪</text>'+
    coin(150,112,32,1)+coin(166,140,22)+star(36,60,9)+star(164,40,7)+star(30,130,6));
  }

  // 会员标识（2026-12-22 用户：会员也要有一个特定的标识）：黑金菱形 + 金猪鼻，配色和猪鼻取自会员卡；猪币是圆的、它是菱形，小到一行字高也分得开
  function vip(){
   const n='pgv'+(++seq),lg=(id,a,b,c)=>'<linearGradient id="'+id+n+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset=".5" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>',hole=(x)=>'<ellipse cx="'+x+'" cy="20.3" rx="1.5" ry="2.3" fill="#211c17"/>';
   return '<svg viewBox="0 0 40 40" class="gzpg-vip" aria-hidden="true"><defs>'+lg('k','#4a4036','#211c17','#0f0d0b')+lg('g','#f6e2a6','#d0a245','#9a7222')+'</defs>'+
    '<g transform="rotate(45 20 20)"><rect x="7" y="7" width="26" height="26" rx="5" fill="url(#k'+n+')" stroke="url(#g'+n+')" stroke-width="2.4"/><rect x="10.6" y="10.6" width="18.8" height="18.8" rx="2.4" fill="none" stroke="#e6c983" stroke-width=".9" opacity=".7"/></g>'+
    '<ellipse cx="20" cy="20.3" rx="8" ry="5.9" fill="url(#g'+n+')"/>'+hole(17.2)+hole(22.8)+'</svg>';
  }
  // 得到会员：标识 + 金色「会员 +N 天」，和「猪币 +N」上下一对
  const vipDays=(n)=>'<b class="gzpg-vd">'+vip()+'<span>会员</span> +'+n+' <span>天</span></b>';

  // 一次到账好几样：一样一格（同「新手宝箱」弹窗）。card = GongzhuShopPv.card() 那张真会员卡
  const loot=(n,coinSvg,v,card)=>'<div class="gzpg-loot">'+(n?'<div><i>'+coinSvg+'</i><b>'+n+'</b></div>':'')+'<div class="is-card"><i><span>'+card+'</span></i><b>'+v+'</b></div></div>';

  // 游客头像：同一张小脸，没上色
  const guest=()=>'<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#e7e2d8"/><g transform="translate(6.1 9.5) scale(.37)">'+small('calm',GREY)+'</g></svg>';

  /* 进入页进度条（2026-12-22 用户：弯弯扭扭的不好看，改成直的；跑的猪要用游戏里那只猪头，不要简化的）。动画 class 沿用 me-pv.css，睁眼 / 闭眼两层叠放
   * 三版，?gzpigs=b&gzbar=a|b|c（不写 = a）：a 大脸在条上蹦着走 / b 大脸嵌在条头上当滑块 / c 送猪那只整只小跑
   * 掉线：条发灰、前面没走完的一截断成小圆点，猪趴在原地打盹。返回 { html, y }，y = 猪的落点离条中线多远 */
  function runner(v, bigHead){
   const two=(f)=>'<g class="gzld-head"><g class="gzld-open">'+f()+'</g><g class="gzld-shut">'+f('sleep')+'</g></g>';
   const z=(x,y)=>'<g class="gzld-z"><path transform="translate('+x+' '+y+')" d="M0 0h5l-5 6h5M8 -10h4l-4 5h4" fill="none" stroke="#3d5878" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g>';
   const face=(s,y)=>(m)=>'<g transform="scale('+s+') translate(-70 '+y+')">'+bigHead(m||'awake')+'</g>';
   if(v==='b')return{y:0,html:'<g class="gzpg-knob">'+two(face(.32,-66))+'</g>'+z(17,-24)};
   if(v==='c'&&root.GongzhuSocial)return{y:-3.5,html:'<g class="gzld-hop gzpg-trot">'+two((m)=>root.GongzhuSocial.pigDlg(m).replace('<svg ','<svg x="-28" y="-45.6" width="56" height="56" '))+'</g>'+z(20,-40)};
   return{y:-3.5,html:'<g class="gzld-hop">'+two(face(.33,-117))+'</g>'+z(19,-38)};
  }

  // 商店「金猪头」牌背：酒红底、金框、标准猪的单色剪影。盖住 gongzhu-back-pv.css 的 .gzk-p
  (function back(){
   const G='#e0b96a',D='#a1312a',lg=(id,x2,y2,st)=>'<linearGradient id="'+id+'" x1="0" y1="0" x2="'+x2+'" y2="'+y2+'">'+st.map(([o,c,a])=>'<stop offset="'+o+'" stop-color="'+c+'"'+(a==null?'':' stop-opacity="'+a+'"')+'/>').join('')+'</linearGradient>';
   const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><defs>'+lg('g','.6','1',[[0,'#ac372c'],[1,'#972c23']])+lg('s','1','1',[[0,'#fff','.07'],['.5','#fff',0],[1,'#000','.06']])+'</defs><rect width="100" height="140" fill="url(#g)"/>'+
    '<rect x="8" y="8" width="84" height="124" rx="6" fill="none" stroke="'+G+'" stroke-width="2.4"/><g transform="translate(19.2 40.96) scale(.44)">'+mono(G,D)+'</g><rect width="100" height="140" fill="url(#s)"/></svg>';
   const st=document.createElement('style');
   st.textContent=['.gz-deal-card','.gz-pile-top','.gz-pfly-back','.gz-hand .gz-card.gz-card-back','.gz-back'].map((x)=>'html.gzpg.gzk-p '+x).join(',')+'{background:url("data:image/svg+xml,'+encodeURIComponent(svg)+'") center / 100% 100% no-repeat,#ac372c}'+
    '.gzpg-vd{display:inline-flex;align-items:center;gap:7px;margin-bottom:6px;font:700 20px/1 "GZ Num","GZ Serif","Noto Serif SC","Songti SC",Georgia,serif;font-variant-numeric:lining-nums;color:#a9802f}.gzpg-vd span{font-size:17px;letter-spacing:.06em}.gzpg-vip{width:32px;height:32px;flex:none}'+
    '.gzpg .gzld-t .r,.gzpg .gzld-t .l{stroke-width:7}.gzpg .gzld.is-bad .r{stroke-dasharray:0 12;stroke:rgba(29,27,24,.2)}.gzpg .gzld.is-bad .l{stroke:#cdb3ac}'+
    '.gzpg-knob .gzld-head{transform-origin:50% 50%}.gzpg-trot .gzp-la rect{animation:gzp-leg .2s ease-in-out infinite alternate}.gzpg-trot .gzp-lb rect{animation:gzp-leg .2s ease-in-out infinite alternate-reverse}'+
    '.gzpg .gzld.is-slow .gzld-row,.gzpg .gzld.is-bad .gzld-row{margin-top:8px}.gzld.is-bad .gzpg-trot .gzld-head{animation:gzpg-nap 2.4s ease-in-out infinite}@keyframes gzpg-nap{0%,100%{transform:none}50%{transform:scale(1.03,.95)}}'+
    '.gzld.is-slow .gzpg-trot rect{animation-duration:.55s}.gzld.is-bad .gzpg-trot rect{animation:none}@media (prefers-reduced-motion:reduce){.gzpg-trot rect{animation:none!important}}'+
    '.gzpg-loot{display:flex;gap:10px;width:100%}.gzpg-loot>div{flex:1 1 0;min-width:0;display:grid;justify-items:center;align-content:space-between;gap:16px;padding:16px 6px 14px;border-radius:14px;background:#f3eee3}.gzpg-loot>.is-card{flex:0 1 178px;margin:0 auto}'+
    '.gzpg-loot i{font-style:normal;display:grid;place-items:center;height:102px}.gzpg-loot i>svg{width:52px;height:52px}.gzpg-loot i>span{position:relative;display:block;width:164px;height:102px}'+
    '.gzpg-loot i>span>.gzvt-mini{position:absolute;left:0;top:0;width:164px;height:102px;margin:0;transform:rotate(-3deg);animation:none;filter:drop-shadow(0 3px 4px rgba(29,27,24,.22))}.gzpg-loot i>span>.gzvt-mini>.gzvc-card{transform:scale(.547)}'+
    '.gzpg-loot b{font:700 18px/1 "GZ Num","GZ Serif","Noto Serif SC","Songti SC",Georgia,serif;font-variant-numeric:lining-nums;color:#a9802f}.gzpg-loot .gzvt-mini b,.gzpg-loot .gzvt-mini small{font-family:"GZ Serif","Noto Serif SC","Songti SC",serif}'+
    '.gzart-svg.gzpg-dlg{width:150px;margin:0 auto}';
   document.head.appendChild(st);document.documentElement.classList.add('gzpg');
  })();

  root.GongzhuPig={MOOD,GREY,head,small,mono,body,save,lock,phone,guest,runner,vip,vipDays,loot};
})(window);
