import type { Metadata } from "next";
import { QueueView } from "./queue-view";

export const metadata: Metadata = { title: "My Queue" };
export default function Page() {
  return <QueueView />;
}
