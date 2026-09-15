import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ProRačuni",
    template: "%s · ProRačuni",
  },
  description: "Preprosti računi za mala slovenska podjetja.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sl" suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
