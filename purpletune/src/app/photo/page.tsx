import type { Metadata } from "next";
import { PhotoView } from "./photo-view";

export const metadata: Metadata = { title: "Photo Recognition" };
export default function Page() {
  return <PhotoView />;
}
