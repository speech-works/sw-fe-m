import { ImageSourcePropType } from "react-native";

/** One clean picture per video, and only the face for a small round one: no name tag, no caption, no old logo. */
export const COVERS: Record<string, { cover: ImageSourcePropType; face: ImageSourcePropType }> = {
  IDENTIFICATION: { cover: require("../../../../assets/library/covers/IDENTIFICATION.webp"), face: require("../../../../assets/library/covers/IDENTIFICATION-face.webp") },
  ACCEPTANCE: { cover: require("../../../../assets/library/covers/ACCEPTANCE.webp"), face: require("../../../../assets/library/covers/ACCEPTANCE-face.webp") },
  VOCAL_WARMUP: { cover: require("../../../../assets/library/covers/VOCAL_WARMUP.webp"), face: require("../../../../assets/library/covers/VOCAL_WARMUP-face.webp") },
  CANCELLATIONS: { cover: require("../../../../assets/library/covers/CANCELLATIONS.webp"), face: require("../../../../assets/library/covers/CANCELLATIONS-face.webp") },
  CONTINUOUS_PHONATION: { cover: require("../../../../assets/library/covers/CONTINUOUS_PHONATION.webp"), face: require("../../../../assets/library/covers/CONTINUOUS_PHONATION-face.webp") },
  EASY_ONSET: { cover: require("../../../../assets/library/covers/EASY_ONSET.webp"), face: require("../../../../assets/library/covers/EASY_ONSET-face.webp") },
  SELF_DISCLOSURE: { cover: require("../../../../assets/library/covers/SELF_DISCLOSURE.webp"), face: require("../../../../assets/library/covers/SELF_DISCLOSURE-face.webp") },
  PASSIVE_AIRFLOW: { cover: require("../../../../assets/library/covers/PASSIVE_AIRFLOW.webp"), face: require("../../../../assets/library/covers/PASSIVE_AIRFLOW-face.webp") },
  COGNITIVE_RESTRUCTURING: { cover: require("../../../../assets/library/covers/COGNITIVE_RESTRUCTURING.webp"), face: require("../../../../assets/library/covers/COGNITIVE_RESTRUCTURING-face.webp") },
  YAWN_SIGH_TECHNIQUE: { cover: require("../../../../assets/library/covers/YAWN_SIGH_TECHNIQUE.webp"), face: require("../../../../assets/library/covers/YAWN_SIGH_TECHNIQUE-face.webp") },
  HIERARCHY_EXPOSURE: { cover: require("../../../../assets/library/covers/HIERARCHY_EXPOSURE.webp"), face: require("../../../../assets/library/covers/HIERARCHY_EXPOSURE-face.webp") },
  PROLONGED_SPEECH: { cover: require("../../../../assets/library/covers/PROLONGED_SPEECH.webp"), face: require("../../../../assets/library/covers/PROLONGED_SPEECH-face.webp") },
  VALUES_CLARIFICATION: { cover: require("../../../../assets/library/covers/VALUES_CLARIFICATION.webp"), face: require("../../../../assets/library/covers/VALUES_CLARIFICATION-face.webp") },
  VOLUNTARY_STUTTERING: { cover: require("../../../../assets/library/covers/VOLUNTARY_STUTTERING.webp"), face: require("../../../../assets/library/covers/VOLUNTARY_STUTTERING-face.webp") },
  LIGHT_ARTICULATORY_CONTACT: { cover: require("../../../../assets/library/covers/LIGHT_ARTICULATORY_CONTACT.webp"), face: require("../../../../assets/library/covers/LIGHT_ARTICULATORY_CONTACT-face.webp") },
  FEARED_WORD_APPROACH: { cover: require("../../../../assets/library/covers/FEARED_WORD_APPROACH.webp"), face: require("../../../../assets/library/covers/FEARED_WORD_APPROACH-face.webp") },
  ACT_DEFUSION: { cover: require("../../../../assets/library/covers/ACT_DEFUSION.webp"), face: require("../../../../assets/library/covers/ACT_DEFUSION-face.webp") },
  GLOTTAL_FRY: { cover: require("../../../../assets/library/covers/GLOTTAL_FRY.webp"), face: require("../../../../assets/library/covers/GLOTTAL_FRY-face.webp") },
};
