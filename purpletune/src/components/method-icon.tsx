import { Camera, Keyboard, Mic } from "lucide-react";
import type { SearchMethod } from "@/lib/types";

const ICONS = { text: Keyboard, voice: Mic, photo: Camera };
export const METHOD_LABEL: Record<SearchMethod, string> = { text: "Teks", voice: "Suara", photo: "Foto" };
export function MethodIcon({ method }: { method: SearchMethod }) {
  const Icon = ICONS[method];
  return <Icon className="size-[18px] shrink-0 text-secondary" aria-label={METHOD_LABEL[method]} />;
}
