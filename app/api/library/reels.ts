import axiosClient from "../axiosClient";

/** One Library video, in the order they open. */
export interface LibraryReel {
  techniqueId: string;
  name: string;
  tutorialId: string;
  /** The day it opens, YYYY-MM-DD. Null once it is open. */
  opensOn: string | null;
}

/** Every video that is open for this person, then the next one. */
export async function getLibraryReels(): Promise<LibraryReel[]> {
  const response = await axiosClient.get("/library/reels");
  return response.data.reels;
}
