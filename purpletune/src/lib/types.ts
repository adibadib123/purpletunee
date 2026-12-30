export interface Video {
  videoId: string;
  title: string;
  channelTitle: string;
  channelId: string;
  thumbnail: string;
  durationSec: number | null;
  isLive: boolean;
  publishedAt: string;
  viewCount: number | null;
  /** False when the owner only allows playback on youtube.com. */
  embeddable: boolean;
  /** When this metadata was last read from YouTube. */
  fetchedAt: number;
  /** Set when YouTube no longer returns the video. */
  unavailable?: boolean;
}

export interface Track extends Video {
  uid: string;
  addedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  items: Track[];
  createdAt: number;
  updatedAt: number;
  /** Tombstone, so a deletion also reaches the user's other devices. */
  deletedAt?: number | null;
}

export type SearchMethod = "text" | "voice" | "photo";

export interface HistoryEntry {
  id: string;
  keyword: string;
  method: SearchMethod;
  searchedAt: number;
  resultCount: number;
}

export interface SearchPage {
  videos: Video[];
  nextPageToken: string | null;
}

export type ApiErrorCode =
  | "NO_KEY" | "KEY_REJECTED" | "QUOTA" | "RATE_LIMITED" | "BAD_REQUEST" | "UPSTREAM" | "NETWORK";
