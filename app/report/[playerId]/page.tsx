import { buildDataset } from "@/data/generate";
import { ParentReportView } from "@/components/report/ParentReportView";

export function generateStaticParams() {
  return buildDataset(new Date()).players.map((p) => ({ playerId: p.id }));
}

export default async function ReportPage({ params }: { params: Promise<{ playerId: string }> }) {
  const { playerId } = await params;
  return <ParentReportView playerId={playerId} />;
}
