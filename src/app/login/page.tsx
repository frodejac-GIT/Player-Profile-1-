import type { Metadata } from "next";
import { features } from "@/lib/features";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default function LoginPage() {
  return <LoginForm smsLogin={features.smsLogin} />;
}
