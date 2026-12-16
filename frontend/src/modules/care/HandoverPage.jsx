import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowLeftRight, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createHandover,
  fetchAuthorisedServiceUsers,
  fetchHandovers,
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

export function HandoverPage() {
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

  const [form, setForm] = useState({
    direction: 'OUTGOING',
    shiftDate: new Date().toISOString().slice(0, 10),
    shiftType: 'MORNING',
    summary: '',
    importantUpdates: '',
    outstandingTasks: '',
    risksAndConcerns: '',
  });

  useEffect(() => {
    fetchAuthorisedServiceUsers().then((l) => setServiceUsers(l || [])).catch(() => {});
  }, []);

  const loadRecords = async (suId = selectedSuId) => {
    setLoading(true);
    try {
      const res = await fetchHandovers({ serviceUserId: suId || undefined, limit: 20 });
      setRecords(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load handovers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedSuId) {
      setContext(null);
      loadRecords('');
      return;
    }
    setLoadingContext(true);
    fetchServiceUserContext(selectedSuId).then(setContext).catch(() => setContext(null)).finally(() => setLoadingContext(false));
    loadRecords(selectedSuId);
  }, [selectedSuId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isDemoMode || submitting) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await createHandover({
        serviceUserId: selectedSuId || null,
        ...form,
        importantUpdates: form.importantUpdates || null,
        outstandingTasks: form.outstandingTasks || null,
        risksAndConcerns: form.risksAndConcerns || null,
      });
      setSuccess('Shift handover recorded.');
      setForm((p) => ({ ...p, summary: '', importantUpdates: '', outstandingTasks: '', risksAndConcerns: '' }));
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not save handover.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: 'shiftDate', header: 'Date', render: (r) => String(r.shiftDate).slice(0, 10) },
    { key: 'direction', header: 'Direction', render: (r) => <Badge variant={r.direction === 'INCOMING' ? 'teal' : 'neutral'}>{r.direction}</Badge> },
    { key: 'shiftType', header: 'Shift' },
    { key: 'serviceUser', header: 'Service User', render: (r) => (r.serviceUser ? `${r.serviceUser.firstName} ${r.serviceUser.lastName}` : 'Shift-Wide') },
    { key: 'summary', header: 'Summary' },
    { key: 'recordedBy', header: 'Staff', render: (r) => `${r.recordedBy?.firstName || ''} ${r.recordedBy?.lastName || ''}` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Handover"
        description="Incoming & outgoing handovers, important updates, outstanding tasks, risks & concerns, and shift summaries."
        badge={<Badge variant="teal">Shift Continuity</Badge>}
        actions={<Button variant="outline" size="sm" asChild><Link to="/"><ArrowLeft className="h-4 w-4" /><span>Dashboard</span></Link></Button>}
      />
      {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
      {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}

      <ServiceUserContextPanel serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} context={context} loadingContext={loadingContext} allowAllOption />

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ArrowLeftRight className="h-4 w-4 text-teal-600" /><span>Record Shift Handover</span></CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField id="ho-dir" label="Handover Type" required>
                <Select id="ho-dir" value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })}>
                  <option value="INCOMING">Incoming Handover</option>
                  <option value="OUTGOING">Outgoing Handover</option>
                </Select>
              </FormField>
              <FormField id="ho-date" label="Shift Date" required>
                <Input id="ho-date" type="date" value={form.shiftDate} onChange={(e) => setForm({ ...form, shiftDate: e.target.value })} required />
              </FormField>
              <FormField id="ho-shift" label="Shift" required>
                <Select id="ho-shift" value={form.shiftType} onChange={(e) => setForm({ ...form, shiftType: e.target.value })}>
                  <option value="MORNING">Morning</option>
                  <option value="AFTERNOON">Afternoon</option>
                  <option value="EVENING">Evening</option>
                  <option value="NIGHT">Night</option>
                </Select>
              </FormField>
            </div>
            <FormField id="ho-sum" label="Shift Summary" required>
              <Textarea id="ho-sum" rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} required />
            </FormField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField id="ho-upd" label="Important Updates">
                <Textarea id="ho-upd" rows={2} value={form.importantUpdates} onChange={(e) => setForm({ ...form, importantUpdates: e.target.value })} />
              </FormField>
              <FormField id="ho-tasks" label="Outstanding Tasks">
                <Textarea id="ho-tasks" rows={2} value={form.outstandingTasks} onChange={(e) => setForm({ ...form, outstandingTasks: e.target.value })} />
              </FormField>
              <FormField id="ho-risks" label="Risks & Concerns">
                <Textarea id="ho-risks" rows={2} value={form.risksAndConcerns} onChange={(e) => setForm({ ...form, risksAndConcerns: e.target.value })} />
              </FormField>
            </div>
            <Button type="submit" disabled={isDemoMode || submitting}>
              <Plus className="h-4 w-4" />
              <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Saving...' : 'Save Handover'}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Shift Handover Log</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Loading...</p> : <ResponsiveTable columns={columns} data={records} emptyMessage="No handovers recorded." />}
        </CardContent>
      </Card>
    </div>
  );
}
