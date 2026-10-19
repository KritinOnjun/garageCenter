import { notFound } from "next/navigation";

// Unknown paths under a locale render the translated [locale]/not-found page.
export default function CatchAllPage() {
  notFound();
}
