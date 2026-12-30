import type { Metadata } from "next";
import { PlaylistsView } from "./playlists-view";

export const metadata: Metadata = { title: "My Playlists" };
export default function Page() {
  return <PlaylistsView />;
}
