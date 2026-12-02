import { SignedInTheme } from "@/components/SignedInTheme";

export default function PracticeLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <SignedInTheme>{children}</SignedInTheme>;
}
