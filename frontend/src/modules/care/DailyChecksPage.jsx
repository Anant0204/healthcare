import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckSquare, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createDailyCheck,
  fetchAuthorisedServiceUsers,
  fetchDailyChecks,
  fetchServiceUserContext,
  updateDailyCheck,
} from '@/services/careService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';
import { ServiceUserContextPanel } from './ServiceUserContextPanel';
import { CareEntrySheet, CareHeaderActions, CareRecordView, CareServiceUserBar, careViewColumn, viewFmt } from './CareLayout';

export function DailyChecksPage() {
  const { isDemoMode } = useAuth();
  const [serviceUsers, setServiceUsers] = useState([]);
  const [selectedSuId, setSelectedSuId] = useState('');
  const [context, setContext] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  const [form, setForm] = useState({
    taskDate: new Date().toISOString().slice(0, 10),
    shiftType: 'MORNING',
    category: 'Safety & Environment',
    title: '',
    notes: '',
  });

  useEffect(() => {
    fetchAuthorisedServiceUsers().then((l) => { setServiceUsers(l || []); if (l?.length) setSelectedSuId(l[0].id); }).catch(() => {});
  }, []);

  const loadRecords = async (suId = selectedSuId) => {
    setLoading(true);
    try {
      const res = await fetchDailyChecks({ serviceUserId: suId, limit: 20 });
      setRecords(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load daily checks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedSuId) { setContext(null); loadRecords(''); return; }
    setLoadingContext(true);
    fetchServiceUserContext(selectedSuId).then(setContext).catch(() => setContext(null)).finally(() => setLoadingContext(false));
    loadRecords(selectedSuId);
  }, [selectedSuId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSuId || isDemoMode || submitting) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await createDailyCheck({
        serviceUserId: selectedSuId,
        ...form,
        notes: form.notes || null,
      });
      setSuccess('Daily check task added.');
      setFormOpen(false);
      setForm((p) => ({ ...p, title: '', notes: '' }));
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not add task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatus = async (row, status) => {
    if (isDemoMode) return;
    try {
      await updateDailyCheck(row.id, { status });
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not update task.');
    }
  };

  const columns = [
    { key: 'taskDate', header: 'Date', render: (r) => String(r.taskDate).slice(0, 10) },
    { key: 'shiftType', header: 'Shift' },
    { key: 'category', header: 'Category' },
    { key: 'title', header: 'Task / Check' },
    { key: 'status', header: 'Status', render: (r) => <Badge variant={r.status === 'COMPLETED' ? 'teal' : r.status === 'OVERDUE' ? 'danger' : 'warning'}>{r.status}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) =>
        r.status === 'PENDING' && !isDemoMode ? (
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" onClick={() => handleStatus(r, 'COMPLETED')}>Complete</Button>
            <Button size="sm" variant="ghost" onClick={() => handleStatus(r, 'SKIPPED')}>Skip</Button>
          </div>
        ) : (
          <span>{r.completedBy ? `${r.completedBy.firstName} ${r.completedBy.lastName}` : '--'}</span>
        ),
    },
    careViewColumn(setViewRecord),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks & Daily Checks"
        description="Daily tasks, routine safety & care checks, and outstanding task completion."
        badge={<Badge variant="teal">Daily Checks</Badge>}
        actions={<CareHeaderActions onAdd={() => { setError(''); setFormOpen(true); }} addLabel="Add Task"><Button variant="outline" size="sm" asChild><Link to="/"><ArrowLeft className="h-4 w-4" /><span>Dashboard</span></Link></Button></CareHeaderActions>}
      />
      {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
      {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}

      <CareServiceUserBar serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} />


      <Card>
        <CardHeader><CardTitle>Daily Tasks & Checks</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Loading...</p> : <ResponsiveTable columns={columns} data={records} emptyMessage="No daily checks recorded." />}
        </CardContent>
      </Card>

      <CareRecordView
        record={viewRecord}
        onClose={() => setViewRecord(null)}
        title="Daily Check"
        fields={(r) => [
          { label: 'Date', value: viewFmt.date(r.taskDate) },
          { label: 'Shift', value: viewFmt.label(r.shiftType) },
          { label: 'Category', value: viewFmt.label(r.category) },
          { label: 'Task / Check', value: r.title },
          { label: 'Status', value: viewFmt.label(r.status) },
          { label: 'Notes', value: r.notes },
          { label: 'Completed At', value: viewFmt.dateTime(r.completedAt) },
          { label: 'Completed By', value: viewFmt.person(r.completedBy) },
          { label: 'Created By', value: viewFmt.person(r.createdBy) },
        ]}
      />

      <CareEntrySheet open={formOpen} onClose={() => setFormOpen(false)} error={error} title="New Daily Check Task">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><CheckSquare className="h-4 w-4 text-sky-500" /><span>Add Daily Task / Check</span></CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField id="dc-date" label="Task Date" required>
                <Input id="dc-date" type="date" value={form.taskDate} onChange={(e) => setForm({ ...form, taskDate: e.target.value })} required />
              </FormField>
              <FormField id="dc-shift" label="Shift" required>
                <Select id="dc-shift" value={form.shiftType} onChange={(e) => setForm({ ...form, shiftType: e.target.value })}>
                  <option value="MORNING">Morning</option>
                  <option value="AFTERNOON">Afternoon</option>
                  <option value="EVENING">Evening</option>
                  <option value="NIGHT">Night</option>
                </Select>
              </FormField>
              <FormField id="dc-cat" label="Category" hint="At least 2 characters" required>
                <Input id="dc-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} minLength={2} maxLength={80} required />
              </FormField>
              <FormField id="dc-title" label="Task / Check Title" hint="At least 2 characters" required>
                <Input id="dc-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Room safety & call bell check" minLength={2} maxLength={150} required />
              </FormField>
            </div>
            <FormField id="dc-notes" label="Notes">
              <Input id="dc-notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </FormField>
            <Button type="submit" disabled={!selectedSuId || isDemoMode || submitting}>
              <Plus className="h-4 w-4" />
              <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Saving...' : 'Add Daily Check'}</span>
            </Button>
          </form>
        </CardContent>
      </Card>
      <ServiceUserContextPanel serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} context={context} loadingContext={loadingContext}  hideSelector />
      </CareEntrySheet>
    </div>
  );
}
