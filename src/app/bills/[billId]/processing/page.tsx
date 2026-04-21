import { ProcessingClient } from "./processing-client";

export default async function ProcessingPage({
  params,
}: {
  params: Promise<{ billId: string }>;
}) {
  const { billId } = await params;
  return <ProcessingClient billId={billId} />;
}

