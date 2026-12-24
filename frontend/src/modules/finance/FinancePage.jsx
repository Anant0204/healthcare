import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, PoundSterling, Printer } from 'lucide-react';
import { createFinanceEntry, fetchFinanceEntries } from '@/services/financeService';
import { fetchServiceUsers } from '@/services/serviceUserService';
import { buildStatement } from '@/utils/financeStatement';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function formatGbp(value) {
  const num = Number(value || 0);
  const abs = Math.abs(num).toFixed(2);
  return num < 0 ? `-£${abs}` : `£${abs}`;
}

export function FinancePage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('compliance:manage');

  const [serviceUsers, setServiceUsers] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [entries, setEntries] = useState([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const latestLoad = useRef(0);
  const [currentBalance, setCurrentBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    entryDate: new Date().toISOString().slice(0, 10),
    description: '',
    type: 'IN',
    amount: '',
  });

  useEffect(() => {
    if (!hasPermission('service_users:view')) return;
    fetchServiceUsers({ status: 'ACTIVE', limit: 50 })
      .then((res) => setServiceUsers(res.items || []))
      .catch(() => {});
  }, [hasPermission]);

  const loadEntries = async (suId = selectedAccount) => {
    // Never leave one account's rows on screen (or in a printout) under another account's name.
    const loadId = (latestLoad.current += 1);
    setLoading(true);
    setError('');
    setEntries([]);
    setCurrentBalance(0);
    try {
      const data = await fetchFinanceEntries(suId);
      if (loadId !== latestLoad.current) return;
      setEntries(data.entries || []);
      setCurrentBalance(data.currentBalance ?? 0);
    } catch (err) {
      if (loadId === latestLoad.current) setError(err.message || 'Unable to load finance log.');
    } finally {
      if (loadId === latestLoad.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadEntries(selectedAccount);
  }, [selectedAccount]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canManage || isDemoMode || submitting) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await createFinanceEntry({
        serviceUserId: selectedAccount || null,
        entryDate: form.entryDate,
        description: form.description.trim(),
        type: form.type,
        amount: Number(form.amount),
      });
      setForm((p) => ({ ...p, description: '', amount: '' }));
      setSuccess('Finance entry recorded.');
      setFormOpen(false);
      await loadEntries(selectedAccount);
    } catch (err) {
      setError(err.message || 'Unable to record finance entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const statement = buildStatement(entries, dateFrom, dateTo);
  const account = serviceUsers.find((su) => su.id === selectedAccount);
  const accountName = account ? `${account.firstName} ${account.lastName} (${account.referenceCode})` : 'Service';
  const invalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const columns = [
    {
      key: 'entryDate',
      header: 'Date',
      render: (row) => (row.entryDate ? String(row.entryDate).slice(0, 10) : '--'),
    },
    { key: 'description', header: 'Description' },
    {
      key: 'moneyIn',
      header: 'Money In',
      render: (row) =>
        row.type === 'IN' ? (
          <span className="font-medium text-emerald-700">{formatGbp(row.amount)}</span>
        ) : (
          '--'
        ),
    },
    {
      key: 'moneyOut',
      header: 'Money Out',
      render: (row) =>
        row.type === 'OUT' ? (
          <span className="font-medium text-red-700">{formatGbp(row.amount)}</span>
        ) : (
          '--'
        ),
    },
    {
      key: 'runningBalance',
      header: 'Running Balance',
      render: (row) => (
        <span className={row.runningBalance < 0 ? 'font-semibold text-red-700' : 'font-semibold text-navy-900'}>
          {formatGbp(row.runningBalance)}
        </span>
      ),
    },
    {
      key: 'createdBy',
      header: 'Added By',
      render: (row) =>
        row.createdBy ? `${row.createdBy.firstName} ${row.createdBy.lastName}` : '--',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        className="print:hidden"
        title="Finance Log"
        description="Track service and client financial transactions with running balances."
        badge={
          <Badge variant={currentBalance < 0 ? 'danger' : 'teal'}>
            Current Balance: {formatGbp(currentBalance)}
          </Badge>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              disabled={loading || invalidRange || Boolean(error)}
            >
              <Printer className="h-4 w-4" />
              <span>Print Statement</span>
            </Button>
            {canManage && !isDemoMode && (
              <Button size="sm" onClick={() => { setError(''); setFormOpen(true); }}>
                <Plus className="h-4 w-4" />
                <span>Add Entry</span>
              </Button>
            )}
          </>
        }
      />

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      <Card className="print:hidden">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <PoundSterling className="h-4 w-4 text-teal-700" />
              <span>Account</span>
            </CardTitle>
            <CardDescription>Select the Service account or a specific client.</CardDescription>
          </div>
          <div className="w-full sm:w-72">
            <Select
              aria-label="Select finance account"
              value={selectedAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
            >
              <option value="">Service</option>
              {serviceUsers.map((su) => (
                <option key={su.id} value={su.id}>
                  {su.firstName} {su.lastName} ({su.referenceCode})
                </option>
              ))}
            </Select>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField id="fin-from" label="Statement From">
            <Input id="fin-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </FormField>
          <FormField
            id="fin-to"
            label="Statement To"
            error={invalidRange ? 'Must be on or after the From date.' : undefined}
          >
            <Input id="fin-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </FormField>
        </CardContent>
      </Card>

      <Drawer
        open={formOpen}
        onClose={() => setFormOpen(false)}
        busy={submitting}
        title="Add Finance Entry"
        description="Entries are append-only; add a reverse entry to correct mistakes."
      >
        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
            <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField id="fin-date" label="Date" required>
                <Input
                  id="fin-date"
                  type="date"
                  value={form.entryDate}
                  onChange={(e) => setForm((p) => ({ ...p, entryDate: e.target.value }))}
                  required
                />
              </FormField>
              <FormField id="fin-desc" label="Description" required className="lg:col-span-2">
                <Input
                  id="fin-desc"
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  minLength={2}
                  maxLength={250}
                  required
                  placeholder="e.g. Petty cash top-up / Shopping"
                />
              </FormField>
              <FormField id="fin-type" label="Type" required>
                <Select
                  id="fin-type"
                  value={form.type}
                  onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                >
                  <option value="IN">IN (Money In)</option>
                  <option value="OUT">OUT (Money Out)</option>
                </Select>
              </FormField>
              <FormField id="fin-amount" label="Amount (£)" required>
                <Input
                  id="fin-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={form.amount}
                  onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                  required
                  placeholder="0.00"
                />
              </FormField>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={submitting} className="min-h-[44px]">
                  <Plus className="h-4 w-4" />
                  <span>{submitting ? 'Saving...' : 'Add Entry'}</span>
                </Button>
              </div>
            </form>
      </Drawer>

      <Card>
        <CardHeader>
          <CardTitle>Statement: {accountName}</CardTitle>
          <CardDescription>
            {dateFrom || 'First entry'} to {dateTo || 'latest entry'} · {statement.rows.length} transactions, oldest first
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
          ) : (
            <div className="space-y-4">
              <dl className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4 print:grid-cols-4">
                {[
                  ['Opening Balance', statement.opening],
                  ['Total In', statement.totalIn],
                  ['Total Out', statement.totalOut],
                  ['Closing Balance', statement.closing],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-slate-200 p-3">
                    <dt className="text-xs text-slate-500">{label}</dt>
                    <dd className="font-semibold text-navy-900">{formatGbp(value)}</dd>
                  </div>
                ))}
              </dl>
              <ResponsiveTable
                columns={columns}
                data={statement.rows}
                emptyMessage={entries.length ? 'No entries in this period.' : 'No finance entries recorded yet.'}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
