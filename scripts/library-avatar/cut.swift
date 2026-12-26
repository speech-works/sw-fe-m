import Vision
import CoreImage
import AVFoundation
import AppKit
// segv video first count outdir : one steady cut-out per frame (the request keeps its state between frames)
let a = CommandLine.arguments, first = Int(a[2])!, count = Int(a[3])!
let asset = AVURLAsset(url: URL(fileURLWithPath: a[1])); let track = asset.tracks(withMediaType: .video)[0]
let rd = try AVAssetReader(asset: asset); let o = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]); rd.add(o); rd.startReading()
let r = VNGeneratePersonSegmentationRequest(); r.qualityLevel = .accurate; r.outputPixelFormat = kCVPixelFormatType_OneComponent8
let h = VNSequenceRequestHandler(); let cx = CIContext(); let cs = CGColorSpace(name: CGColorSpace.sRGB)!
var n = 0
while let sb = o.copyNextSampleBuffer(), n < first + count { autoreleasepool {
  if n >= first - 3, let p = CMSampleBufferGetImageBuffer(sb) {
    try! h.perform([r], on: p)
    if n >= first {
      let img = CIImage(cvPixelBuffer: p); var m = CIImage(cvPixelBuffer: r.results!.first!.pixelBuffer)
      m = m.transformed(by: CGAffineTransform(scaleX: img.extent.width/m.extent.width, y: img.extent.height/m.extent.height))
      try! cx.writePNGRepresentation(of: img, to: URL(fileURLWithPath: a[4] + String(format: "/%03d.png", n-first)), format: .RGBA8, colorSpace: cs)
      try! cx.writePNGRepresentation(of: m.cropped(to: img.extent), to: URL(fileURLWithPath: a[4] + String(format: "/m%03d.png", n-first)), format: .RGBA8, colorSpace: cs)
    } }
  n += 1 } }
