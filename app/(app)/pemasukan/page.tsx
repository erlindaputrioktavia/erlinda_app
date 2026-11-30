import { TransactionPage } from '@/components/transaction-page';

export default async function IncomePage({
  searchParams,
}: {
  searchParams: { month?: string; category?: string; source?: string };
}) {
  return <TransactionPage type="income" searchParams={searchParams} />;
}
