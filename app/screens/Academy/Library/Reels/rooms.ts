import { ImageSourcePropType } from "react-native";

/** What is around each video: the wall above it, the join, and the floor below. */
export const ROOMS: Record<string, { top?: ImageSourcePropType; fix?: ImageSourcePropType; foot: ImageSourcePropType }> = {
  IDENTIFICATION: { top: require("../../../../assets/library/rooms/IDENTIFICATION-top.webp"), fix: require("../../../../assets/library/rooms/IDENTIFICATION-fix.webp"), foot: require("../../../../assets/library/rooms/IDENTIFICATION-foot.webp") },
  ACCEPTANCE: { foot: require("../../../../assets/library/rooms/ACCEPTANCE-foot.webp") },
  VOCAL_WARMUP: { foot: require("../../../../assets/library/rooms/VOCAL_WARMUP-foot.webp") },
  CANCELLATIONS: { top: require("../../../../assets/library/rooms/CANCELLATIONS-top.webp"), fix: require("../../../../assets/library/rooms/CANCELLATIONS-fix.webp"), foot: require("../../../../assets/library/rooms/CANCELLATIONS-foot.webp") },
  CONTINUOUS_PHONATION: { top: require("../../../../assets/library/rooms/CONTINUOUS_PHONATION-top.webp"), fix: require("../../../../assets/library/rooms/CONTINUOUS_PHONATION-fix.webp"), foot: require("../../../../assets/library/rooms/CONTINUOUS_PHONATION-foot.webp") },
  EASY_ONSET: { foot: require("../../../../assets/library/rooms/EASY_ONSET-foot.webp") },
  SELF_DISCLOSURE: { foot: require("../../../../assets/library/rooms/SELF_DISCLOSURE-foot.webp") },
  PASSIVE_AIRFLOW: { top: require("../../../../assets/library/rooms/PASSIVE_AIRFLOW-top.webp"), fix: require("../../../../assets/library/rooms/PASSIVE_AIRFLOW-fix.webp"), foot: require("../../../../assets/library/rooms/PASSIVE_AIRFLOW-foot.webp") },
  COGNITIVE_RESTRUCTURING: { foot: require("../../../../assets/library/rooms/COGNITIVE_RESTRUCTURING-foot.webp") },
  YAWN_SIGH_TECHNIQUE: { top: require("../../../../assets/library/rooms/YAWN_SIGH_TECHNIQUE-top.webp"), fix: require("../../../../assets/library/rooms/YAWN_SIGH_TECHNIQUE-fix.webp"), foot: require("../../../../assets/library/rooms/YAWN_SIGH_TECHNIQUE-foot.webp") },
  HIERARCHY_EXPOSURE: { foot: require("../../../../assets/library/rooms/HIERARCHY_EXPOSURE-foot.webp") },
  PROLONGED_SPEECH: { foot: require("../../../../assets/library/rooms/PROLONGED_SPEECH-foot.webp") },
  VALUES_CLARIFICATION: { foot: require("../../../../assets/library/rooms/VALUES_CLARIFICATION-foot.webp") },
  VOLUNTARY_STUTTERING: { top: require("../../../../assets/library/rooms/VOLUNTARY_STUTTERING-top.webp"), fix: require("../../../../assets/library/rooms/VOLUNTARY_STUTTERING-fix.webp"), foot: require("../../../../assets/library/rooms/VOLUNTARY_STUTTERING-foot.webp") },
  LIGHT_ARTICULATORY_CONTACT: { top: require("../../../../assets/library/rooms/LIGHT_ARTICULATORY_CONTACT-top.webp"), fix: require("../../../../assets/library/rooms/LIGHT_ARTICULATORY_CONTACT-fix.webp"), foot: require("../../../../assets/library/rooms/LIGHT_ARTICULATORY_CONTACT-foot.webp") },
  FEARED_WORD_APPROACH: { foot: require("../../../../assets/library/rooms/FEARED_WORD_APPROACH-foot.webp") },
  ACT_DEFUSION: { foot: require("../../../../assets/library/rooms/ACT_DEFUSION-foot.webp") },
  GLOTTAL_FRY: { top: require("../../../../assets/library/rooms/GLOTTAL_FRY-top.webp"), fix: require("../../../../assets/library/rooms/GLOTTAL_FRY-fix.webp"), foot: require("../../../../assets/library/rooms/GLOTTAL_FRY-foot.webp") },
};
