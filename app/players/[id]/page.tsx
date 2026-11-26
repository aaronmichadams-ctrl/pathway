import { buildDataset } from "@/data/generate";
import { PlayerProfile } from "@/components/players/PlayerProfile";

// Sample roster ids are deterministic, so profiles can be prerendered.
export function generateStaticParams() {
  return buildDataset(new Date()).players.map((p) => ({ id: p.id }));
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlayerProfile id={id} />;
}
