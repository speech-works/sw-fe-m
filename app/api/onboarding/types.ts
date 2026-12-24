// onboarding/types.ts
export type UserAnswerMap = Record<string, any>;

export interface UserOnboardingAnswer {
  id: string;
  userId: string;
  flow: {
    id: string;
    version: string;
  };
  answers: UserAnswerMap;

  createdAt: string;
  updatedAt: string;
}

export interface SubmitAnswersPayload {
  answers: UserAnswerMap;
}

export interface SubmitAnswersResponsePayload {
  answer: UserOnboardingAnswer;
  isComplete: boolean;
  profileCompletionPercent: number;
}
