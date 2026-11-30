// Tests for ios/UprightFrame.swift (named main.swift so it may run top-level code).
//   modules/expo-face-landmarker/ios-tests/run.sh
// Lives outside ios/ so the podspec's "**/*.swift" glob never ships it.

import CoreGraphics
import CoreImage
import Foundation

var failures = 0
func check(_ ok: Bool, _ msg: @autoclosure () -> String) {
  if !ok { failures += 1; print("FAIL: \(msg())") }
}

let turns: [FrameTurn] = [.up, .right, .down, .left]

// 1. The iPhone case seen in build 1.0.5 (50): front camera, buffer mirrored,
//    Frame.orientation .right. In that raw buffer the top of the head points
//    to +x (that is why the old overlay lay on its side). Upright, the head
//    must point up and the chin down, centred.
do {
  let s = UprightSteps(turn: .right, isMirrored: true)
  let top = s.uprightPoint(rawX: 0.8, rawY: 0.5)
  let chin = s.uprightPoint(rawX: 0.2, rawY: 0.5)
  check(abs(top.x - 0.5) < 1e-9 && abs(top.y - 0.2) < 1e-9, "head top should be up, got \(top)")
  check(abs(chin.x - 0.5) < 1e-9 && abs(chin.y - 0.8) < 1e-9, "chin should be down, got \(chin)")
  check(s.uprightSize(raw: CGSize(width: 1920, height: 1080)) == CGSize(width: 1080, height: 1920),
        "1920x1080 landscape buffer should report 1080x1920 portrait")
}

// 2. Sizes: quarter turns swap sides, others keep them.
for t in turns {
  for m in [false, true] {
    let s = UprightSteps(turn: t, isMirrored: m)
    let out = s.uprightSize(raw: CGSize(width: 4, height: 2))
    let swapped = (t == .left || t == .right)
    check(out == (swapped ? CGSize(width: 2, height: 4) : CGSize(width: 4, height: 2)), "size \(t) \(m) -> \(out)")
  }
}

// 3. The pixels Core Image produces match the point model, for every case.
//    A 4x2 image where every pixel has its own colour.
let W = 4, H = 2
func pixelColor(_ i: Int, _ j: Int) -> (UInt8, UInt8, UInt8) {
  return (UInt8(40 + i * 50), UInt8(60 + j * 120), 200)
}
var raw = [UInt8](repeating: 255, count: W * H * 4)
for j in 0..<H { for i in 0..<W {
  let c = pixelColor(i, j); let o = (j * W + i) * 4
  raw[o] = c.0; raw[o + 1] = c.1; raw[o + 2] = c.2; raw[o + 3] = 255
}}
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
let provider = CGDataProvider(data: Data(raw) as CFData)!
let cg = CGImage(width: W, height: H, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: W * 4,
                 space: cs, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
                 provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)!
let ctx = CIContext(options: [.workingColorSpace: NSNull(), .outputColorSpace: NSNull()])
let rawCI = CIImage(cgImage: cg)

func readPixels(_ img: CIImage) -> (Int, Int, [UInt8]) {
  let e = img.extent
  let w = Int(e.width), h = Int(e.height)
  let out = ctx.createCGImage(img, from: e, format: .RGBA8, colorSpace: nil)!
  var buf = [UInt8](repeating: 0, count: w * h * 4)
  let bctx = CGContext(data: &buf, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                       space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  bctx.draw(out, in: CGRect(x: 0, y: 0, width: w, height: h))
  return (w, h, buf)  // row 0 = top
}

for t in turns {
  for m in [false, true] {
    let s = UprightSteps(turn: t, isMirrored: m)
    let up = s.uprightImage(rawCI)
    check(up.extent.origin == .zero, "extent at origin for \(t) \(m): \(up.extent)")
    let (w, h, px) = readPixels(up)
    let want = s.uprightSize(raw: CGSize(width: W, height: H))
    check(w == Int(want.width) && h == Int(want.height), "pixel size \(t) \(m): \(w)x\(h)")
    for j in 0..<H { for i in 0..<W {
      let p = s.uprightPoint(rawX: (Double(i) + 0.5) / Double(W), rawY: (Double(j) + 0.5) / Double(H))
      let ui = Int(p.x * Double(w)), uj = Int(p.y * Double(h))
      let o = (uj * w + ui) * 4
      let c = pixelColor(i, j)
      check(px[o] == c.0 && px[o + 1] == c.1 && px[o + 2] == c.2,
            "\(t) mirrored=\(m): raw (\(i),\(j)) expected at (\(ui),\(uj)), found \(px[o]),\(px[o+1]),\(px[o+2])")
    }}
  }
}

if failures == 0 { print("UprightFrame tests: all passed") } else { print("UprightFrame tests: \(failures) failed"); exit(1) }
