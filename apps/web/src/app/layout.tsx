import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { ConfirmProvider } from "@/components/ui";
import { AuthProvider } from "@/features/auth";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Barangay Management System",
    template: "%s | Barangay Management System",
  },
  description: "Secure staff operations for barangay records and administration.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full"><AuthProvider><ConfirmProvider>{children}</ConfirmProvider></AuthProvider></body>
    </html>
  );
}
