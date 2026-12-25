import Link from "next/link";
import { pt } from "@/i18n/pt";
export default function NotFound() {
  return <div className="wrap"><h1>{pt.notFound}</h1><p><Link className="btn" href="/">{pt.backHome}</Link></p></div>;
}
