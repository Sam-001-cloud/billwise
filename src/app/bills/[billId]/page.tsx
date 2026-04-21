import { BillClient } from "./bill-client";

export default async function BillPage({
  params,
}: {
  params: Promise<{ billId: string }>;
}) {
  const { billId } = await params;
  return <BillClient billId={billId} />;
}

