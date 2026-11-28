import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "되는청약",
  description: "서울·경기 LH·SH·GH 공공임대, 지원할 수 있는 공고를 빠짐없이 찾아드려요",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
