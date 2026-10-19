import { IBM_Plex_Sans_Thai } from "next/font/google";

// Covers Thai and Latin. Google Fonts serves static weights only, so list each one used.
export const plexSansThai = IBM_Plex_Sans_Thai({
  weight: ["400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-plex-sans-thai",
  display: "swap",
});
