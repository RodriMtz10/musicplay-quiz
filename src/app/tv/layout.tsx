import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pantalla TV",
};

export default function TVLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
