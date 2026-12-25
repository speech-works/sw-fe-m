import { ImageSourcePropType } from "react-native";

/** One clean picture per video, and the moving teacher for Home (made by scripts/library-avatar). */
export const COVERS: Record<string, { cover: ImageSourcePropType; avatar: ImageSourcePropType }> = {
  IDENTIFICATION: { cover: require("../../../../assets/library/covers/IDENTIFICATION.webp"), avatar: require("../../../../assets/library/avatars/IDENTIFICATION.webp") },
  ACCEPTANCE: { cover: require("../../../../assets/library/covers/ACCEPTANCE.webp"), avatar: require("../../../../assets/library/avatars/ACCEPTANCE.webp") },
  VOCAL_WARMUP: { cover: require("../../../../assets/library/covers/VOCAL_WARMUP.webp"), avatar: require("../../../../assets/library/avatars/VOCAL_WARMUP.webp") },
  CANCELLATIONS: { cover: require("../../../../assets/library/covers/CANCELLATIONS.webp"), avatar: require("../../../../assets/library/avatars/CANCELLATIONS.webp") },
  CONTINUOUS_PHONATION: { cover: require("../../../../assets/library/covers/CONTINUOUS_PHONATION.webp"), avatar: require("../../../../assets/library/avatars/CONTINUOUS_PHONATION.webp") },
  EASY_ONSET: { cover: require("../../../../assets/library/covers/EASY_ONSET.webp"), avatar: require("../../../../assets/library/avatars/EASY_ONSET.webp") },
  SELF_DISCLOSURE: { cover: require("../../../../assets/library/covers/SELF_DISCLOSURE.webp"), avatar: require("../../../../assets/library/avatars/SELF_DISCLOSURE.webp") },
  PASSIVE_AIRFLOW: { cover: require("../../../../assets/library/covers/PASSIVE_AIRFLOW.webp"), avatar: require("../../../../assets/library/avatars/PASSIVE_AIRFLOW.webp") },
  COGNITIVE_RESTRUCTURING: { cover: require("../../../../assets/library/covers/COGNITIVE_RESTRUCTURING.webp"), avatar: require("../../../../assets/library/avatars/COGNITIVE_RESTRUCTURING.webp") },
  YAWN_SIGH_TECHNIQUE: { cover: require("../../../../assets/library/covers/YAWN_SIGH_TECHNIQUE.webp"), avatar: require("../../../../assets/library/avatars/YAWN_SIGH_TECHNIQUE.webp") },
  HIERARCHY_EXPOSURE: { cover: require("../../../../assets/library/covers/HIERARCHY_EXPOSURE.webp"), avatar: require("../../../../assets/library/avatars/HIERARCHY_EXPOSURE.webp") },
  PROLONGED_SPEECH: { cover: require("../../../../assets/library/covers/PROLONGED_SPEECH.webp"), avatar: require("../../../../assets/library/avatars/PROLONGED_SPEECH.webp") },
  VALUES_CLARIFICATION: { cover: require("../../../../assets/library/covers/VALUES_CLARIFICATION.webp"), avatar: require("../../../../assets/library/avatars/VALUES_CLARIFICATION.webp") },
  VOLUNTARY_STUTTERING: { cover: require("../../../../assets/library/covers/VOLUNTARY_STUTTERING.webp"), avatar: require("../../../../assets/library/avatars/VOLUNTARY_STUTTERING.webp") },
  LIGHT_ARTICULATORY_CONTACT: { cover: require("../../../../assets/library/covers/LIGHT_ARTICULATORY_CONTACT.webp"), avatar: require("../../../../assets/library/avatars/LIGHT_ARTICULATORY_CONTACT.webp") },
  FEARED_WORD_APPROACH: { cover: require("../../../../assets/library/covers/FEARED_WORD_APPROACH.webp"), avatar: require("../../../../assets/library/avatars/FEARED_WORD_APPROACH.webp") },
  ACT_DEFUSION: { cover: require("../../../../assets/library/covers/ACT_DEFUSION.webp"), avatar: require("../../../../assets/library/avatars/ACT_DEFUSION.webp") },
  GLOTTAL_FRY: { cover: require("../../../../assets/library/covers/GLOTTAL_FRY.webp"), avatar: require("../../../../assets/library/avatars/GLOTTAL_FRY.webp") },
};
