// 临时：苹果系统给顶部状态栏取什么颜色（跑在 GitHub 的模拟器里，查完就删）
import UIKit
import WebKit

let env = ProcessInfo.processInfo.environment
let out = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
func log(_ s: String) {
  let f = out.appendingPathComponent("log.txt"), d = (s + "\n").data(using: .utf8)!
  if let h = try? FileHandle(forWritingTo: f) { h.seekToEndOfFile(); h.write(d); try? h.close() } else { try? d.write(to: f) }
}
class VC: UIViewController {
  var w: WKWebView!
  func color(_ k: String) -> String {
    guard w.responds(to: NSSelectorFromString(k)), let c = w.value(forKey: k) as? UIColor else { return "nil" }
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0; c.getRed(&r, green: &g, blue: &b, alpha: &a)
    return "\(Int((r * 255).rounded())),\(Int((g * 255).rounded())),\(Int((b * 255).rounded())),\(a)"
  }
  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = UIColor(red: 243/255, green: 238/255, blue: 227/255, alpha: 1)
    let c = WKWebViewConfiguration()
    let pre = """
    Object.defineProperty(navigator,'doNotTrack',{value:'1'});
    try{localStorage.setItem('gs.nick.v1','小满');localStorage.setItem('gz.nick.v1','小满');localStorage.setItem('gz.tut.v1','1');localStorage.setItem('gz.expask.v1','1');localStorage.setItem('gz.guide.v1','["x"]');
    localStorage.setItem('gz.shop.v1',JSON.stringify({vip:Date.now()+9e8,own:{back:['o'],felt:['paper','vip'],frame:['none']},use:{back:'o',felt:'vip',frame:'none'}}))}catch(e){}
    """
    c.userContentController.addUserScript(WKUserScript(source: pre, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    if env["MASK_FIRST"] == "1" {
      c.userContentController.addUserScript(WKUserScript(source: "var z=document.createElement('style');z.id='zz';z.textContent='#gzDialogMask{display:flex!important}';document.documentElement.appendChild(z);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    if env["FIX"] == "1" {
      let js = "var s=document.createElement('div');s.style.cssText='position:fixed;top:0;left:0;right:0;height:16px;z-index:2147483647;pointer-events:none;background:#f3eee3;-webkit-mask-image:linear-gradient(transparent,transparent);mask-image:linear-gradient(transparent,transparent)';document.body.appendChild(s);"
      c.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    }
    w = WKWebView(frame: view.bounds, configuration: c)
    w.scrollView.contentInsetAdjustmentBehavior = .never
    w.isOpaque = false; w.backgroundColor = view.backgroundColor
    view.addSubview(w)
  }
  var began = false
  override func viewDidAppear(_ a: Bool) {
    super.viewDidAppear(a); if began { return }; began = true
    let i = view.safeAreaInsets
    log("系统 \(UIDevice.current.systemVersion) 安全区 \(i)")
    w.frame = view.bounds
    if #available(iOS 26.0, *) { w.obscuredContentInsets = UIEdgeInsets(top: i.top, left: 0, bottom: 0, right: 0) }
    w.scrollView.contentInset = UIEdgeInsets(top: i.top, left: 0, bottom: 0, right: 0)
    w.load(URLRequest(url: URL(string: env["URL"]!)!))
    Task { await run() }
  }
  func js(_ s: String) async -> String { do { return "\(try await w.evaluateJavaScript(s) ?? "")" } catch { return "错 \(error.localizedDescription)" } }
  let info = "(()=>{const e=document.elementsFromPoint(innerWidth/2,4).slice(0,4).map(x=>x.id||x.className||x.tagName).join(' < ');const m=[...document.querySelectorAll('.gz-dialog-mask,.gzmp-mask,.gzc-mask')].filter(x=>x.getClientRects().length).map(x=>x.id||x.className).join('|');return innerWidth+'x'+innerHeight+' 顶上:'+e+' 遮罩:'+m})()"
  func mark(_ n: String) async {
    log("\(n)  取色 \(color("_sampledTopFixedPositionContentColor"))  页面 \(await js(info))")
    log("SHOT \(n)")
    try? await Task.sleep(nanoseconds: 3_500_000_000)
  }
  func wait(_ s: Double) async { try? await Task.sleep(nanoseconds: UInt64(s * 1e9)) }
  func run() async {
    if env["MASK_FIRST"] == "1" {   // 一打开就有弹窗（系统第一次取色时遮罩在）
      await wait(3); await mark("0-early-mask")
      _ = await js("document.getElementById('zz').remove();1")
    }
    await wait(6); await mark("1-start")
    for _ in 0..<3 { _ = await js("(()=>{const m=[...document.querySelectorAll('.gzmp-mask,.gz-notice:not([hidden]),.gzsh-vpop,.gz-dialog-mask:not([hidden])')].filter(x=>x.getClientRects().length).pop();if(m){const x=m.querySelector('[data-later],[data-x],[data-k=no],[data-close]');if(x)x.click()}return 1})()"); await wait(0.4) }
    await wait(3); await mark("2-table")
    _ = await js("document.getElementById('gzDialogMask').hidden=false;1"); await wait(2); await mark("3-dialog-open")
    _ = await js("document.getElementById('gzDialogMask').hidden=true;1"); await wait(3); await mark("4-dialog-closed")
    log("DONE")
  }
}
class AD: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    window = UIWindow(frame: UIScreen.main.bounds); window!.rootViewController = VC(); window!.makeKeyAndVisible(); return true
  }
}
UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(AD.self))
