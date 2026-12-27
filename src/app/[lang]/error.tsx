"use client";
import { useParams } from "next/navigation";
import { Broken } from "@/components/Broken";

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  const { lang } = useParams<{ lang: string }>();
  // Recarregar busca os dados de novo; só refazer a tela repetiria o mesmo erro.
  return <Broken error={error} lang={lang} retry={() => location.reload()} />;
}
