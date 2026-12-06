import type { Metadata } from "next";
import JoinByCode from "@/components/JoinByCode";

export const metadata: Metadata = {
  title: "Rejoindre un salon avec un code — Blind test rap",
  description: "Un pote t'a donné un code de salon ? Tape les 5 caractères et tu arrives directement dans sa partie de blind test rap français.",
  alternates: { canonical: "/rejoindre" },
};

export default function RejoindrePage() {
  return (
    <main className="max-w-md mx-auto px-5 pt-10 pb-32">
      <JoinByCode />
    </main>
  );
}
