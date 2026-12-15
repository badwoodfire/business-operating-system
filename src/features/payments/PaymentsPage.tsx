import PageHeader from '../../components/ui/PageHeader';
import RecordManager from '../../components/workspace/RecordManager';
import SummaryTile from '../../components/ui/SummaryTile';
import { makeId, useBusinessStore } from '../../store/BusinessStore';
import type { PaymentRecord, PaymentStatus, PaymentMethod } from '../../types';

const columns = [
  { key: 'id', label: 'Payment ID' },
  { key: 'orderId', label: 'Order' },
  { key: 'customerName', label: 'Customer' },
  { key: 'method', label: 'Method' },
  { key: 'amount', label: 'Amount (PKR)' },
  { key: 'status', label: 'Status' },
  { key: 'date', label: 'Date' },
];

export default function PaymentsPage() {
  const { payments, orders, updatePayments } = useBusinessStore();

  const fields = [
    {
      name: 'orderId',
      label: 'Linked order',
      type: 'select' as const,
      options: orders.map((order) => ({
        value: order.id,
        label: `${order.id} — ${order.customerName} — PKR ${order.total.toLocaleString('en-PK')}`,
      })),
    },
    {
      name: 'method',
      label: 'Payment method',
      type: 'select' as const,
      options: ['cod', 'bank_transfer', 'easypaisa', 'jazzcash', 'card'].map((value) => ({
        value,
        label: value.replace('_', ' '),
      })),
    },
    { name: 'amount', label: 'Amount (PKR)', type: 'number' as const },
    {
      name: 'status',
      label: 'Payment status',
      type: 'select' as const,
      options: ['received', 'pending', 'overdue'].map((value) => ({ value, label: value })),
    },
    { name: 'date', label: 'Date', type: 'date' as const },
  ];

  const reconcileOrderBalance = (orderId: string, rows: PaymentRecord[]): PaymentRecord[] => {
    const order = orders.find((row) => row.id === orderId);
    if (!order) return rows;
    const manualRows = rows.filter((payment) => payment.orderId === orderId && payment.source !== 'order');
    const allocated = manualRows.reduce((sum, payment) => sum + payment.amount, 0);
    const remaining = Math.max(0, order.total - allocated);
    const generated = rows.find((payment) => payment.orderId === orderId && payment.source === 'order' && payment.status !== 'received');
    const withoutGenerated = rows.filter((payment) => payment.id !== generated?.id);
    if (remaining <= 0) return withoutGenerated;
    const balance: PaymentRecord = {
      id: generated?.id ?? makeId('PAY'),
      orderId,
      customerName: order.customerName,
      method: order.paymentMethod,
      amount: remaining,
      status: 'pending',
      date: order.date,
      source: 'order',
    };
    return [balance, ...withoutGenerated];
  };

  const save = (values: Record<string, string | number>, id?: string): boolean => {
    const orderId = String(values.orderId ?? '');
    const order = orders.find((row) => row.id === orderId);
    const amount = Number(values.amount);
    const status = values.status as PaymentStatus;
    const previous = payments.find((payment) => payment.id === id);

    if (!order) {
      window.alert('Please select an existing order for this payment.');
      return false;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      window.alert('Enter a payment amount greater than zero.');
      return false;
    }

    // A payment amount can be allocated only once across received, pending and overdue records.
    // The automatically generated order-balance row is recalculated separately.
    const otherAllocated = payments
      .filter((payment) => payment.orderId === orderId && payment.id !== id && payment.source !== 'order')
      .reduce((sum, payment) => sum + payment.amount, 0);
    if (otherAllocated + amount > order.total) {
      const remaining = Math.max(0, order.total - otherAllocated);
      window.alert(`This exceeds the unallocated order balance. Only PKR ${remaining.toLocaleString('en-PK')} remains.`);
      return false;
    }

    const item: PaymentRecord = {
      id: id ?? makeId('PAY'),
      orderId,
      customerName: order.customerName,
      method: values.method as PaymentMethod,
      amount,
      status,
      date: String(values.date),
      source: 'manual',
    };

    let nextPayments = id
      ? payments.map((row) => row.id === id ? item : row)
      : [item, ...payments];

    // If an edited payment moved to another order, restore that order's outstanding balance too.
    if (previous && previous.orderId !== orderId) {
      nextPayments = reconcileOrderBalance(previous.orderId, nextPayments);
    }
    nextPayments = reconcileOrderBalance(orderId, nextPayments);
    updatePayments(nextPayments);
    return true;
  };

  const removePayment = (paymentId: string) => {
    const removed = payments.find((payment) => payment.id === paymentId);
    let nextPayments = payments.filter((payment) => payment.id !== paymentId);
    if (removed) nextPayments = reconcileOrderBalance(removed.orderId, nextPayments);
    updatePayments(nextPayments);
  };

  const total = (status: PaymentStatus) =>
    payments.filter((payment) => payment.status === status).reduce((sum, payment) => sum + payment.amount, 0);

  return <>
    <PageHeader title="Payments" description="Record payments against orders and follow outstanding balances." />
    <section className="summary-grid">
      <SummaryTile label="Received" value={total('received').toLocaleString('en-PK')} hint="PKR" tone="success" />
      <SummaryTile label="Pending" value={total('pending').toLocaleString('en-PK')} hint="PKR" tone="warning" />
      <SummaryTile label="Overdue" value={total('overdue').toLocaleString('en-PK')} hint="PKR" tone="danger" />
    </section>
    <RecordManager
      title="Payment register"
      description="Choose an existing order. The customer name is filled from that order automatically."
      createLabel="Record payment"
      fields={fields}
      columns={columns}
      rows={payments}
      onSave={save}
      onDelete={removePayment}
    />
  </>;
}
