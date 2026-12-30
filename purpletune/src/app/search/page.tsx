import type { Metadata } from "next";
import { Suspense } from "react";
import { RowSkeletons } from "@/components/ui";
import { SearchView } from "./search-view";

export const metadata: Metadata = { title: "Search Music" };
export default function Page() {
  return <Suspense fallback={<RowSkeletons />}><SearchView /></Suspense>;
}
