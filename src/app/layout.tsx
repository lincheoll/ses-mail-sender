import type { Metadata } from "next";
import "./globals.css";
import { I18nProvider } from "@/i18n/client";

export const metadata: Metadata = {
  title: "AWS SES Mail Sender",
  description: "Bulk email sending system",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-gray-50 min-h-screen">
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
