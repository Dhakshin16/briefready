import type { Metadata } from "next";
import { ClientAnswer } from "@/components/ClientAnswer";

export const metadata: Metadata = {
  title: "A few quick questions about your project",
  robots: { index: false, follow: false },
};

export default function AnswerPage() {
  return <ClientAnswer />;
}
