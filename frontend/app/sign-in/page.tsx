import type { Metadata } from "next";
import Collector from "../(dashboard)/collector/collector";

export const metadata: Metadata = { title: "Operator sign-in", robots: { index: false, follow: false } };

export default function SignInPage() {
  return <div className="container-shell py-8"><Collector /></div>;
}
