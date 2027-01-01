import "@fontsource/noto-sans-bengali/bengali-400.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/source-serif-4/wght-italic.css";
import "./globals.css";
import "./workspace.css";
import "./brief.css";
import "./agreement.css";
import "./studio.css";
import "./tasks.css";
import "./fight.css";
export const metadata = {
  title: "BriefReady — Client brief workspace",
  description:
    "Review a client message, verify scope and copy your project brief.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
