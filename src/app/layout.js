import "./globals.css";

export const metadata = {
  title: "WatchTogether",
  description: "Watch movies in sync with a friend",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}