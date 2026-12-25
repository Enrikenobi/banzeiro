/** Remonta a cada troca de tela, o que dispara a entrada animada. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="screen">{children}</div>;
}
