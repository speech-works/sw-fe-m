import CoreGraphics
import CoreImage

// MARK: - Turning a VisionCamera frame upright (iOS)
//
// The contract Android keeps, and that the JS overlay and analyzer rely on:
// MediaPipe sees an UPRIGHT, UNMIRRORED image, so landmarks, imageWidth/Height
// and headPose all live in portrait space as another person would see you.
// JS then mirrors x itself ((1 - p.x) in FacialOutlines/FaceGuide) for the
// selfie view.
//
// iOS VisionCamera never rotates the video-data buffers: they stay in the
// sensor's landscape layout, and for the front camera they are also mirrored
// along the buffer's own x axis. Frame.orientation says how far the buffer is
// turned, Frame.isMirrored says whether it is flipped. MediaPipe's
// MPImage(orientation:) does not help here: it uses the orientation to find the
// face but hands landmarks back in the raw sideways buffer, which drew the
// overlay 90 degrees off and pushed roll near 90 degrees, where the yaw/pitch
// decomposition swings wildly (the false "head moved sharply" warnings).
//
// So the plugin turns the pixels upright itself, the same way the Android
// plugin rotates its bitmap by rotationDegrees.
//
// This file only uses CoreGraphics + CoreImage so it can be compiled and
// tested on a Mac: see modules/expo-face-landmarker/ios-tests/run.sh.

/// How a raw buffer is turned, matching UIImage.Orientation's four plain cases
/// (VisionCamera only ever reports these four).
enum FrameTurn: Equatable {
  case up     // already upright
  case right  // turn 90 degrees clockwise to make it upright
  case down   // turn 180 degrees
  case left   // turn 90 degrees counter-clockwise
}

/// The steps that make a raw frame upright and unmirrored:
/// first undo the mirror along the buffer's x axis, then turn.
struct UprightSteps: Equatable {
  let unmirrorX: Bool
  let turn: FrameTurn

  init(turn: FrameTurn, isMirrored: Bool) {
    self.unmirrorX = isMirrored
    self.turn = turn
  }

  /// True when the upright image swaps the raw width and height.
  var swapsSides: Bool { turn == .left || turn == .right }

  /// Size of the upright image for a raw buffer of `raw` size.
  func uprightSize(raw: CGSize) -> CGSize {
    swapsSides ? CGSize(width: raw.height, height: raw.width) : raw
  }

  /// Where a normalized point of the raw buffer (x right, y down, 0...1) lands
  /// in the upright image. Pure model of what `uprightImage` does to pixels.
  func uprightPoint(rawX: Double, rawY: Double) -> (x: Double, y: Double) {
    let x = unmirrorX ? 1 - rawX : rawX
    let y = rawY
    switch turn {
    case .up: return (x, y)
    case .right: return (1 - y, x)      // 90 degrees clockwise
    case .down: return (1 - x, 1 - y)
    case .left: return (y, 1 - x)       // 90 degrees counter-clockwise
    }
  }

  /// The raw image turned upright and unmirrored, with its extent at the origin.
  func uprightImage(_ raw: CIImage) -> CIImage {
    var img = raw
    if unmirrorX {
      img = img.oriented(.upMirrored)
    }
    switch turn {
    case .up: break
    case .right: img = img.oriented(.right)
    case .down: img = img.oriented(.down)
    case .left: img = img.oriented(.left)
    }
    let e = img.extent
    return img.transformed(by: CGAffineTransform(translationX: -e.origin.x, y: -e.origin.y))
  }
}
