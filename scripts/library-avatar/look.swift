// look video every [first count] : what is on screen? One JSON line per looked-at frame, in pixels from the top left.
import Vision
import AVFoundation
let a = CommandLine.arguments, every = Int(a[2])!, first = a.count > 3 ? Int(a[3])! : 0, last = a.count > 4 ? first + Int(a[4])! : Int.max
let asset = AVURLAsset(url: URL(fileURLWithPath: a[1])); let track = asset.tracks(withMediaType: .video)[0]
let rd = try AVAssetReader(asset: asset)
let o = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]); rd.add(o); rd.startReading()
func open(_ r: VNFaceLandmarkRegion2D?) -> Double {
  guard let p = r?.normalizedPoints, p.count > 2 else { return 0 }
  let x = p.map { Double($0.x) }, y = p.map { Double($0.y) }
  return (y.max()! - y.min()!) / max(0.001, x.max()! - x.min()!)
}
var n = 0
while let sb = o.copyNextSampleBuffer(), n < last { autoreleasepool {
  if n >= first, (n - first) % every == 0, let p = CMSampleBufferGetImageBuffer(sb) {
    let W = Double(CVPixelBufferGetWidth(p)), H = Double(CVPixelBufferGetHeight(p))
    let f = VNDetectFaceLandmarksRequest(), h = VNDetectHumanHandPoseRequest(), t = VNRecognizeTextRequest()
    h.maximumHandCount = 2; t.recognitionLevel = .fast; t.minimumTextHeight = 0.012; t.usesLanguageCorrection = false
    try! VNImageRequestHandler(cvPixelBuffer: p).perform([f, h, t])
    func px(_ b: CGRect) -> [Double] { [b.minX * W, (1 - b.maxY) * H, b.width * W, b.height * H] }
    let face = (f.results ?? []).max { $0.boundingBox.width < $1.boundingBox.width }
    let hands = (h.results ?? []).flatMap { ((try? $0.recognizedPoints(.all)) ?? [:]).values.filter { $0.confidence > 0.35 }.map { [Double($0.location.x) * W, (1 - Double($0.location.y)) * H] } }
    let text = (t.results ?? []).compactMap { r -> [Double]? in
      guard let c = r.topCandidates(1).first, c.confidence > 0.4, c.string.filter({ $0.isLetter }).count >= 4 else { return nil }; return px(r.boundingBox) }
    let l = face?.landmarks
    let d: [String: Any] = ["n": n, "w": W, "h": H, "face": face.map { px($0.boundingBox) } ?? [], "eyes": min(open(l?.leftEye), open(l?.rightEye)), "mouth": open(l?.innerLips), "hands": hands, "text": text]
    print(String(data: try! JSONSerialization.data(withJSONObject: d), encoding: .utf8)!)
  }
  n += 1 } }
