import { Suspense } from "react";
import Invitation from "@/components/Invitation";

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-night" />}>
      <Invitation />
    </Suspense>
  );
}
