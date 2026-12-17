import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Configuración",
};

export default function SetupLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
