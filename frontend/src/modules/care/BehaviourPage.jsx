import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LineChart, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createBehaviour,
  fetchAuthorisedServiceUsers,
  fetchBehaviours,
  fetchServiceUserContext,
} from '@/services/careService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';
import { ServiceUserContextPanel } from './ServiceUserContextPanel';
import { CareEntrySheet, CareHeaderActions, CareRecordView, CareServiceUserBar, careViewColumn, viewFmt } from './CareLayout';
import { toLocalDateTimeInput } from '@/utils/dateTime';

export function BehaviourPage() {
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
    occurredAt: toLocalDateTimeInput(),
    severity: 'LOW',
    antecedent: '',
    behaviour: '',
    consequence: '',
    deEscalationUsed: '',
    followUpNotes: '',
  });

  useEffect(() => {
    fetchAuthorisedServiceUsers().then((l) => { setServiceUsers(l || []); if (l?.length) setSelectedSuId(l[0].id); }).catch(() => {});
  }, []);

  const loadRecords = async (suId = selectedSuId) => {
    setLoading(true);
    try {
      const res = await fetchBehaviours({ serviceUserId: suId, limit: 20 });
      setRecords(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load behaviour records.');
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
      await createBehaviour({
        serviceUserId: selectedSuId,
        ...form,
        occurredAt: form.occurredAt ? new Date(form.occurredAt).toISOString() : undefined,
        deEscalationUsed: form.deEscalationUsed || null,
        followUpNotes: form.followUpNotes || null,
      });
      setSuccess('ABC behaviour record saved.');
      setFormOpen(false);
      setForm((p) => ({ ...p, antecedent: '', behaviour: '', consequence: '', deEscalationUsed: '', followUpNotes: '' }));
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not save ABC record.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: 'occurredAt', header: 'Date / Time', render: (r) => new Date(r.occurredAt).toLocaleString() },
    { key: 'severity', header: 'Severity', render: (r) => <Badge variant={r.severity === 'HIGH' || r.severity === 'CRITICAL' ? 'danger' : 'warning'}>{r.severity}</Badge> },
    { key: 'antecedent', header: 'Antecedent (A)' },
    { key: 'behaviour', header: 'Behaviour (B)' },
    { key: 'consequence', header: 'Consequence (C)' },
    careViewColumn(setViewRecord),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Behaviour Monitoring"
        description="Structured ABC charts (Antecedent, Behaviour, Consequence) and de-escalation tracking."
        badge={<Badge variant="teal">ABC Charts</Badge>}
        actions={<CareHeaderActions onAdd={() => { setError(''); setForm((p) => ({ ...p, occurredAt: toLocalDateTimeInput() })); setFormOpen(true); }} addLabel="Add ABC Record"><Button variant="outline" size="sm" asChild><Link to="/"><ArrowLeft className="h-4 w-4" /><span>Dashboard</span></Link></Button></CareHeaderActions>}
      />
      {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
      {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}

      <CareServiceUserBar serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} />


      <Card>
        <CardHeader><CardTitle>Behaviour & ABC History</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Loading...</p> : <ResponsiveTable columns={columns} data={records} emptyMessage="No behaviour records yet." />}
        </CardContent>
      </Card>

      <CareRecordView
        record={viewRecord}
        onClose={() => setViewRecord(null)}
        title="ABC Behaviour Record"
        fields={(r) => [
          { label: 'Date / Time', value: viewFmt.dateTime(r.occurredAt) },
          { label: 'Severity', value: viewFmt.label(r.severity) },
          { label: 'Antecedent (A)', value: r.antecedent },
          { label: 'Behaviour (B)', value: r.behaviour },
          { label: 'Consequence (C)', value: r.consequence },
          { label: 'De-escalation Used', value: r.deEscalationUsed },
          { label: 'Follow-up Notes', value: r.followUpNotes },
          { label: 'Recorded By', value: viewFmt.person(r.recordedBy) },
        ]}
      />

      <CareEntrySheet open={formOpen} onClose={() => setFormOpen(false)} error={error} title="New ABC Behaviour Record">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><LineChart className="h-4 w-4 text-fuchsia-600" /><span>Record ABC Behaviour Entry</span></CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="bh-time" label="Occurred At" required>
                <Input id="bh-time" type="datetime-local" value={form.occurredAt} onChange={(e) => setForm({ ...form, occurredAt: e.target.value })} required />
              </FormField>
              <FormField id="bh-sev" label="Severity" required>
                <Select id="bh-sev" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </Select>
              </FormField>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField id="bh-a" label="Antecedent (What happened before)" hint="At least 3 characters" required>
                <Textarea id="bh-a" rows={2} value={form.antecedent} onChange={(e) => setForm({ ...form, antecedent: e.target.value })} minLength={3} maxLength={2000} required />
              </FormField>
              <FormField id="bh-b" label="Behaviour (Observed action)" hint="At least 3 characters" required>
                <Textarea id="bh-b" rows={2} value={form.behaviour} onChange={(e) => setForm({ ...form, behaviour: e.target.value })} minLength={3} maxLength={2000} required />
              </FormField>
              <FormField id="bh-c" label="Consequence (What happened after)" hint="At least 3 characters" required>
                <Textarea id="bh-c" rows={2} value={form.consequence} onChange={(e) => setForm({ ...form, consequence: e.target.value })} minLength={3} maxLength={2000} required />
              </FormField>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="bh-de" label="De-escalation Strategies Used">
                <Input id="bh-de" value={form.deEscalationUsed} onChange={(e) => setForm({ ...form, deEscalationUsed: e.target.value })} />
              </FormField>
              <FormField id="bh-fu" label="Follow-up Notes">
                <Input id="bh-fu" value={form.followUpNotes} onChange={(e) => setForm({ ...form, followUpNotes: e.target.value })} />
              </FormField>
            </div>
            <Button type="submit" disabled={!selectedSuId || isDemoMode || submitting}>
              <Plus className="h-4 w-4" />
              <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Saving...' : 'Save ABC Chart'}</span>
            </Button>
          </form>
        </CardContent>
      </Card>
      <ServiceUserContextPanel serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} context={context} loadingContext={loadingContext}  hideSelector />
      </CareEntrySheet>
    </div>
  );
}
