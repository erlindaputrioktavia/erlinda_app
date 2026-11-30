import { TransactionPage } from '@/components/transaction-page';

export default async function ExpensePage({
  searchParams,
}: {
  searchParams: { month?: string; category?: string; source?: string };
}) {
  return <TransactionPage type="expense" searchParams={searchParams} />;
}
