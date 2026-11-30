import VisionCamera
import MediaPipeTasksVision
import CoreMedia
import CoreVideo
import CoreImage
import UIKit

// MARK: - iOS FrameProcessorPlugin for face landmark detection (VIDEO mode)
//
// Registered in ExpoFaceLandmarkerFrameProcessorPlugin.mm via
// VISION_EXPORT_SWIFT_FRAME_PROCESSOR. Called from JS as
// faceLandmarkerPlugin.call(frame).
//
// Uses VIDEO running mode with monotonically increasing timestamps for
// better temporal coherence and less landmark jitter vs IMAGE mode.
// Outputs blendshapes + landmarks + headPose + imageWidth/imageHeight.
//
// Every frame is first turned upright and unmirrored (see UprightFrame.swift),
// so all outputs are in the same portrait space the Android plugin returns.

@objc(ExpoFaceLandmarkerFrameProcessorPlugin)
public class ExpoFaceLandmarkerFrameProcessorPlugin: FrameProcessorPlugin {

  private var faceLandmarker: FaceLandmarker?
  private var lastTimestampMs: Int64 = -1

  // Upright copies are rendered on the GPU into pooled BGRA buffers (the only
  // format MPImage(pixelBuffer:) takes). No colour management: MediaPipe just
  // wants the camera's pixel values.
  private let ciContext = CIContext(options: [
    .workingColorSpace: NSNull(),
    .outputColorSpace: NSNull(),
    .cacheIntermediates: false,
  ])
  private var pool: CVPixelBufferPool?
  private var poolWidth = 0
  private var poolHeight = 0
  private var lastSetupLog = ""

  // The upright copy is scaled so its short side is at most this many pixels.
  // MediaPipe resizes to 128-256 px internally, and Android halves its frames
  // for the same reason.
  private let maxShortSide: CGFloat = 540

  public override init(proxy: VisionCameraProxyHolder, options: [AnyHashable: Any]! = [:]) {
    super.init(proxy: proxy, options: options)
    setupLandmarker()
  }

  private func setupLandmarker() {
    let modelPath = Bundle.main.path(forResource: "face_landmarker", ofType: "task")
      ?? Bundle(for: ExpoFaceLandmarkerFrameProcessorPlugin.self)
           .path(forResource: "face_landmarker", ofType: "task")
    guard let path = modelPath else {
      print("[ExpoFaceLandmarkerPlugin] ⚠️ face_landmarker.task not found")
      return
    }
    do {
      let options = FaceLandmarkerOptions()
      options.baseOptions.modelAssetPath = path
      options.runningMode = .video
      options.numFaces = 1
      options.outputFaceBlendshapes = true
      options.outputFacialTransformationMatrixes = true
      options.minFaceDetectionConfidence = 0.5
      options.minFacePresenceConfidence = 0.5
      options.minTrackingConfidence = 0.5
      faceLandmarker = try FaceLandmarker(options: options)
      print("[ExpoFaceLandmarkerPlugin] ✅ FaceLandmarker (VIDEO) initialized")
    } catch {
      print("[ExpoFaceLandmarkerPlugin] ❌ Init failed: \(error)")
    }
  }

  public override func callback(_ frame: Frame, withArguments arguments: [AnyHashable: Any]?) -> Any? {
    guard let landmarker = faceLandmarker else { return nil }

    let sampleBuffer = frame.buffer

    // Monotonically increasing timestamp in ms
    let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
    var timestampMs = Int64(CMTimeGetSeconds(pts) * 1000)
    if timestampMs <= lastTimestampMs {
      timestampMs = lastTimestampMs + 1
    }
    lastTimestampMs = timestampMs

    guard let rawBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return nil }
    let steps = UprightSteps(turn: Self.turn(of: frame.orientation), isMirrored: frame.isMirrored)
    guard let pixelBuffer = uprightBuffer(from: rawBuffer, steps: steps) else { return nil }
    let imageWidth = CVPixelBufferGetWidth(pixelBuffer)
    let imageHeight = CVPixelBufferGetHeight(pixelBuffer)

    let setupLog = "raw \(CVPixelBufferGetWidth(rawBuffer))x\(CVPixelBufferGetHeight(rawBuffer)) "
      + "turn=\(steps.turn) (UIImage.Orientation \(frame.orientation.rawValue)) mirrored=\(frame.isMirrored) "
      + "-> upright \(imageWidth)x\(imageHeight)"
    if setupLog != lastSetupLog {
      lastSetupLog = setupLog
      print("[ExpoFaceLandmarkerPlugin] frame \(setupLog)")
    }

    do {
      // The pixels are already upright, so MediaPipe gets .up and its
      // landmarks come back in this upright, unmirrored space.
      let mpImage = try MPImage(pixelBuffer: pixelBuffer, orientation: .up)
      let result = try landmarker.detect(videoFrame: mpImage, timestampInMilliseconds: Int(timestampMs))

      guard let firstFace = result.faceLandmarks.first else { return nil }

      var blendshapes: [[String: Any]] = []
      if let firstBs = result.faceBlendshapes.first {
        blendshapes = firstBs.categories.map { cat in
          ["name": cat.categoryName ?? "", "score": Double(cat.score)]
        }
      }

      let landmarks: [[String: Double]] = firstFace.map { lm -> [String: Double] in
        let x = Double(lm.x)
        let y = Double(lm.y)
        let z = Double(lm.z)
        return ["x": x, "y": y, "z": z]
      }

      var output: [String: Any] = [
        "blendshapes": blendshapes,
        "landmarks": landmarks,
        "imageWidth": imageWidth,
        "imageHeight": imageHeight,
      ]

      // Extract yaw/pitch/roll from the 4×4 facial transformation matrix (column-major).
      // Column-major layout: data[col*4 + row].
      // We use a ZYX Euler decomposition:
      //   yaw   (Y) = atan2(data[2],  data[0])   — R[0][0]=data[0], R[0][2]=data[8]... wait
      // MediaPipe column-major means:
      //   R[row][col] = data[col*4 + row]
      //   data[0]=R00, data[1]=R10, data[2]=R20, data[3]=R30
      //   data[4]=R01, data[5]=R11, data[6]=R21, data[7]=R31
      //   data[8]=R02, data[9]=R12, data[10]=R22
      // ZYX Euler:  yaw=atan2(-R[2][0], R[0][0])=atan2(-data[2], data[0])
      //             pitch=asin(R[1][0])=asin(data[1])
      //             roll=atan2(-R[1][2], R[1][1])=atan2(-data[9], data[5])
      if let matrix = result.facialTransformationMatrixes.first {
        let d = matrix.data  // UnsafeMutablePointer<Float>, column-major
        if matrix.rows * matrix.columns >= 16 {
          let yawRad   = atan2(-Double(d[2]),  Double(d[0]))
          let pitchRad = asin(max(-1, min(1, Double(d[1]))))
          let rollRad  = atan2(-Double(d[9]),  Double(d[5]))
          let toDeg = 180.0 / Double.pi
          output["headPose"] = [
            "yaw":   yawRad   * toDeg,
            "pitch": pitchRad * toDeg,
            "roll":  rollRad  * toDeg,
          ]
        }
      }

      return output
    } catch {
      print("[ExpoFaceLandmarkerPlugin] ❌ Detection error: \(error)")
      return nil
    }
  }

  // MARK: - Upright frame

  /// VisionCamera 4 only reports .up/.right/.down/.left (mirroring comes
  /// separately in Frame.isMirrored). The mirrored cases never arrive; they
  /// fall back to their plain turn.
  static func turn(of orientation: UIImage.Orientation) -> FrameTurn {
    switch orientation {
    case .up, .upMirrored: return .up
    case .right, .rightMirrored: return .right
    case .down, .downMirrored: return .down
    case .left, .leftMirrored: return .left
    @unknown default: return .up
    }
  }

  private func uprightBuffer(from raw: CVPixelBuffer, steps: UprightSteps) -> CVPixelBuffer? {
    var image = steps.uprightImage(CIImage(cvPixelBuffer: raw))
    let shortSide = min(image.extent.width, image.extent.height)
    if shortSide > maxShortSide {
      let k = maxShortSide / shortSide
      image = image.transformed(by: CGAffineTransform(scaleX: k, y: k))
    }
    let width = Int(image.extent.width.rounded(.down))
    let height = Int(image.extent.height.rounded(.down))
    guard width > 0, height > 0, let pool = bufferPool(width: width, height: height) else { return nil }

    var out: CVPixelBuffer?
    guard CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &out) == kCVReturnSuccess,
          let buffer = out else { return nil }
    ciContext.render(image, to: buffer, bounds: CGRect(x: 0, y: 0, width: width, height: height), colorSpace: nil)
    return buffer
  }

  private func bufferPool(width: Int, height: Int) -> CVPixelBufferPool? {
    if let pool, poolWidth == width, poolHeight == height { return pool }
    let attrs: [String: Any] = [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
      kCVPixelBufferWidthKey as String: width,
      kCVPixelBufferHeightKey as String: height,
      kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any](),
      kCVPixelBufferMetalCompatibilityKey as String: true,
    ]
    var newPool: CVPixelBufferPool?
    CVPixelBufferPoolCreate(kCFAllocatorDefault, nil, attrs as CFDictionary, &newPool)
    pool = newPool
    poolWidth = width
    poolHeight = height
    return newPool
  }
}
