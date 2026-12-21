import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Users, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createOneToOne,
  fetchAuthorisedServiceUsers,
  fetchOneToOne,
  fetchServiceUserContext,
} from '@/services/careService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';
import { ServiceUserContextPanel } from './ServiceUserContextPanel';
import { CareEntrySheet, CareHeaderActions, CareRecordView, CareServiceUserBar, careViewColumn, viewFmt } from './CareLayout';
import { toLocalDateTimeInput } from '@/utils/dateTime';

export function OneToOnePage() {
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
    sessionDate: toLocalDateTimeInput(),
    durationMinutes: '60',
    supportFocus: '',
    sessionSummary: '',
    progressNotes: '',
    goalsLinked: '',
  });

  useEffect(() => {
    fetchAuthorisedServiceUsers().then((l) => { setServiceUsers(l || []); if (l?.length) setSelectedSuId(l[0].id); }).catch(() => {});
  }, []);

  const loadRecords = async (suId = selectedSuId) => {
    setLoading(true);
    try {
      const res = await fetchOneToOne({ serviceUserId: suId, limit: 20 });
      setRecords(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load 1:1 records.');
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
      await createOneToOne({
        serviceUserId: selectedSuId,
        sessionDate: form.sessionDate ? new Date(form.sessionDate).toISOString() : undefined,
        durationMinutes: Number(form.durationMinutes),
        supportFocus: form.supportFocus,
        sessionSummary: form.sessionSummary,
        progressNotes: form.progressNotes || null,
        goalsLinked: form.goalsLinked || null,
      });
      setSuccess('One-to-one support session recorded.');
      setFormOpen(false);
      setForm((p) => ({ ...p, supportFocus: '', sessionSummary: '', progressNotes: '', goalsLinked: '' }));
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not save 1:1 session.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: 'sessionDate', header: 'Session', render: (r) => new Date(r.sessionDate).toLocaleString() },
    { key: 'durationMinutes', header: 'Duration', render: (r) => `${r.durationMinutes} min` },
    { key: 'supportFocus', header: 'Focus' },
    { key: 'sessionSummary', header: 'Summary' },
    { key: 'recordedBy', header: 'Staff', render: (r) => `${r.recordedBy?.firstName || ''} ${r.recordedBy?.lastName || ''}` },
    careViewColumn(setViewRecord),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="One-to-One Support"
        description="Dedicated 1:1 support sessions, duration tracking, goals, and progress notes."
        badge={<Badge variant="teal">Support Module</Badge>}
        actions={<CareHeaderActions onAdd={() => { setError(''); setFormOpen(true); }} addLabel="Add Session"><Button variant="outline" size="sm" asChild><Link to="/"><ArrowLeft className="h-4 w-4" /><span>Dashboard</span></Link></Button></CareHeaderActions>}
      />
      {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
      {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}

      <CareServiceUserBar serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} />


      <Card>
        <CardHeader><CardTitle>One-to-One Session History</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Loading...</p> : <ResponsiveTable columns={columns} data={records} emptyMessage="No 1:1 sessions recorded." />}
        </CardContent>
      </Card>

      <CareRecordView
        record={viewRecord}
        onClose={() => setViewRecord(null)}
        title="One-to-One Session"
        fields={(r) => [
          { label: 'Session', value: viewFmt.dateTime(r.sessionDate) },
          { label: 'Duration', value: r.durationMinutes != null ? `${r.durationMinutes} min` : null },
          { label: 'Focus', value: r.supportFocus },
          { label: 'Summary', value: r.sessionSummary },
          { label: 'Progress Notes', value: r.progressNotes },
          { label: 'Goals Linked', value: r.goalsLinked },
          { label: 'Recorded By', value: viewFmt.person(r.recordedBy) },
        ]}
      />

      <CareEntrySheet open={formOpen} onClose={() => setFormOpen(false)} error={error} title="New One-to-One Session">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-4 w-4 text-lime-600" /><span>Record One-to-One Session</span></CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField id="oo-date" label="Session Date & Time" required>
                <Input id="oo-date" type="datetime-local" value={form.sessionDate} onChange={(e) => setForm({ ...form, sessionDate: e.target.value })} required />
              </FormField>
              <FormField id="oo-dur" label="Duration (minutes)" required>
                <Input id="oo-dur" type="number" min="1" max="720" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} required />
              </FormField>
              <FormField id="oo-focus" label="Support Focus" hint="At least 3 characters" required>
                <Input id="oo-focus" value={form.supportFocus} onChange={(e) => setForm({ ...form, supportFocus: e.target.value })} placeholder="e.g. Community access & budgeting" minLength={3} maxLength={200} required />
              </FormField>
            </div>
            <FormField id="oo-sum" label="Session Summary" hint="At least 5 characters" required>
              <Textarea id="oo-sum" rows={2} value={form.sessionSummary} onChange={(e) => setForm({ ...form, sessionSummary: e.target.value })} minLength={5} maxLength={4000} required />
            </FormField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="oo-prog" label="Progress Notes">
                <Textarea id="oo-prog" rows={2} value={form.progressNotes} onChange={(e) => setForm({ ...form, progressNotes: e.target.value })} />
              </FormField>
              <FormField id="oo-goals" label="Linked Care Goals">
                <Textarea id="oo-goals" rows={2} value={form.goalsLinked} onChange={(e) => setForm({ ...form, goalsLinked: e.target.value })} />
              </FormField>
            </div>
            <Button type="submit" disabled={!selectedSuId || isDemoMode || submitting}>
              <Plus className="h-4 w-4" />
              <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Saving...' : 'Save Session'}</span>
            </Button>
          </form>
        </CardContent>
      </Card>
      <ServiceUserContextPanel serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} context={context} loadingContext={loadingContext}  hideSelector />
      </CareEntrySheet>
    </div>
  );
}
