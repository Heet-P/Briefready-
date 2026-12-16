import type { Metadata } from "next";
import AnswerPage from "@/components/AnswerPage";

export const metadata: Metadata = {
  title: "Answer a few questions · BriefReady",
  robots: { index: false },
};

export default function Answer() {
  return <AnswerPage />;
}
