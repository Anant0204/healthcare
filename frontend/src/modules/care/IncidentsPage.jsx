import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createIncident,
  fetchAuthorisedServiceUsers,
  fetchIncidents,
  fetchServiceUserContext,
  updateIncident,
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
import { CareEntrySheet, CareHeaderActions, CareServiceUserBar } from './CareLayout';
import { toLocalDateTimeInput } from '@/utils/dateTime';

const MODE_CONFIG = {
  incidents: {
    title: 'Incident Reporting',
    description: 'Report incidents, accidents, safeguarding concerns, self-harm concerns, near misses, and follow-up actions.',
    categories: [
      { value: 'INCIDENT', label: 'Incident Report' },
      { value: 'ACCIDENT', label: 'Accident Report' },
      { value: 'SAFEGUARDING_CONCERN', label: 'Safeguarding Concern' },
      { value: 'SELF_HARM_CONCERN', label: 'Self-Harm Concern' },
      { value: 'NEAR_MISS', label: 'Near Miss' },
    ],
  },
  safeguarding: {
    title: 'Safeguarding',
    description: 'Dedicated safeguarding concerns, referral references, and follow-up tracking.',
    categories: [
      { value: 'SAFEGUARDING_CONCERN', label: 'Safeguarding Concern' },
      { value: 'SELF_HARM_CONCERN', label: 'Self-Harm Concern' },
    ],
  },
};

export function IncidentsPage({ mode = 'incidents' }) {
  const cfg = MODE_CONFIG[mode] || MODE_CONFIG.incidents;
  const { isDemoMode } = useAuth();
  const [serviceUsers, setServiceUsers] = useState([]);
  const [selectedSuId, setSelectedSuId] = useState('');
  const [context, setContext] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);

  const [records, setRecords] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const [form, setForm] = useState({
    category: cfg.categories[0].value,
    severity: 'MEDIUM',
    occurredAt: toLocalDateTimeInput(),
    location: '',
    title: '',
    description: '',
    immediateAction: '',
    followUpActions: '',
    safeguardingReferralRef: '',
  });

  useEffect(() => {
    setCategoryFilter('');
    setStatusFilter('');
    setForm((p) => ({ ...p, category: cfg.categories[0].value }));
  }, [mode]);

  useEffect(() => {
    fetchAuthorisedServiceUsers()
      .then((list) => {
        setServiceUsers(list || []);
        if (list?.length > 0) setSelectedSuId(list[0].id);
      })
      .catch((err) => setError(err.message || 'Unable to load service users.'));
  }, []);

  const loadRecords = async (suId = selectedSuId, cat = categoryFilter, st = statusFilter) => {
    setLoading(true);
    try {
      const res = await fetchIncidents({
        serviceUserId: suId,
        ...(cat ? { category: cat } : { categories: cfg.categories.map((c) => c.value).join(',') }),
        ...(st ? { status: st } : {}),
        limit: 20,
      });
      setRecords(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load incident reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedSuId) {
      loadRecords('', categoryFilter, statusFilter);
      setContext(null);
      return;
    }
    setLoadingContext(true);
    fetchServiceUserContext(selectedSuId).then(setContext).catch(() => setContext(null)).finally(() => setLoadingContext(false));
    loadRecords(selectedSuId, categoryFilter, statusFilter);
  }, [selectedSuId, mode, categoryFilter, statusFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSuId || isDemoMode || submitting) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await createIncident({
        serviceUserId: selectedSuId,
        ...form,
        occurredAt: form.occurredAt ? new Date(form.occurredAt).toISOString() : undefined,
        location: form.location || null,
        immediateAction: form.immediateAction || null,
        followUpActions: form.followUpActions || null,
        safeguardingReferralRef: form.safeguardingReferralRef || null,
      });
      setSuccess(`${cfg.title} entry recorded.`);
      setFormOpen(false);
      setForm((p) => ({ ...p, title: '', description: '', immediateAction: '', followUpActions: '', safeguardingReferralRef: '' }));
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = async (row) => {
    if (isDemoMode) return;
    try {
      await updateIncident(row.id, { status: 'CLOSED' });
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not close incident.');
    }
  };

  const columns = [
    { key: 'occurredAt', header: 'Occurred', render: (r) => new Date(r.occurredAt).toLocaleString() },
    { key: 'category', header: 'Category', render: (r) => <Badge variant="warning">{r.category.replace(/_/g, ' ')}</Badge> },
    { key: 'severity', header: 'Severity', render: (r) => <Badge variant={r.severity === 'HIGH' || r.severity === 'CRITICAL' ? 'danger' : 'neutral'}>{r.severity}</Badge> },
    { key: 'title', header: 'Title' },
    { key: 'status', header: 'Status', render: (r) => <Badge variant={r.status === 'CLOSED' ? 'teal' : 'neutral'}>{r.status}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) =>
        r.status !== 'CLOSED' && !isDemoMode ? (
          <Button size="sm" variant="outline" onClick={() => handleClose(r)}>Close</Button>
        ) : '--',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={cfg.title}
        description={cfg.description}
        badge={<Badge variant="danger">Governance</Badge>}
        actions={<CareHeaderActions onAdd={() => { setError(''); setFormOpen(true); }} addLabel="Add Report"><Button variant="outline" size="sm" asChild><Link to="/"><ArrowLeft className="h-4 w-4" /><span>Dashboard</span></Link></Button></CareHeaderActions>}
      />
      {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
      {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}

      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:w-72">
            <FormField id="inc-su-top" label="Service User">
              <Select id="inc-su-top" value={selectedSuId} onChange={(e) => setSelectedSuId(e.target.value)}>
                {!selectedSuId && <option value="">Select service user...</option>}
                {serviceUsers.map((su) => (
                  <option key={su.id} value={su.id}>
                    {su.firstName} {su.lastName} ({su.referenceCode})
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={categoryFilter === '' && statusFilter === '' ? 'default' : 'outline'}
              onClick={() => {
                setCategoryFilter('');
                setStatusFilter('');
              }}
              className="min-h-[44px]"
            >
              All
            </Button>
            {cfg.categories.map((c) => (
              <Button
                key={c.value}
                type="button"
                size="sm"
                variant={categoryFilter === c.value ? 'default' : 'outline'}
                onClick={() => {
                  setStatusFilter('');
                  setCategoryFilter(c.value);
                  setForm((p) => ({ ...p, category: c.value }));
                }}
                className="min-h-[44px]"
              >
                {c.label}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={statusFilter === 'OPEN' ? 'default' : 'outline'}
              onClick={() => {
                setCategoryFilter('');
                setStatusFilter((prev) => (prev === 'OPEN' ? '' : 'OPEN'));
              }}
              className="min-h-[44px]"
            >
              Follow-up Actions (Open)
            </Button>
          </div>
        </div>
      </div>



      <Card>
        <CardHeader><CardTitle>{cfg.title} Log</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Loading...</p> : <ResponsiveTable columns={columns} data={records} emptyMessage="No reports recorded." />}
        </CardContent>
      </Card>

      <CareEntrySheet open={formOpen} onClose={() => setFormOpen(false)} error={error} title="New Report">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-red-600" /><span>Submit {cfg.title}</span></CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField id="inc-cat" label="Category" required>
                <Select id="inc-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {cfg.categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </Select>
              </FormField>
              <FormField id="inc-sev" label="Severity" required>
                <Select id="inc-sev" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </Select>
              </FormField>
              <FormField id="inc-time" label="Occurred At" required>
                <Input id="inc-time" type="datetime-local" value={form.occurredAt} onChange={(e) => setForm({ ...form, occurredAt: e.target.value })} required />
              </FormField>
              <FormField id="inc-loc" label="Location">
                <Input id="inc-loc" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </FormField>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="inc-title" label="Incident Title" hint="At least 3 characters" required>
                <Input id="inc-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} minLength={3} maxLength={150} required />
              </FormField>
              <FormField id="inc-ref" label="Safeguarding / External Referral Ref">
                <Input id="inc-ref" value={form.safeguardingReferralRef} onChange={(e) => setForm({ ...form, safeguardingReferralRef: e.target.value })} />
              </FormField>
            </div>
            <FormField id="inc-desc" label="Detailed Description" hint="At least 5 characters" required>
              <Textarea id="inc-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} minLength={5} maxLength={4000} required />
            </FormField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="inc-imm" label="Immediate Action Taken">
                <Textarea id="inc-imm" rows={2} value={form.immediateAction} onChange={(e) => setForm({ ...form, immediateAction: e.target.value })} />
              </FormField>
              <FormField id="inc-fu" label="Follow-up Actions">
                <Textarea id="inc-fu" rows={2} value={form.followUpActions} onChange={(e) => setForm({ ...form, followUpActions: e.target.value })} />
              </FormField>
            </div>
            <Button type="submit" disabled={!selectedSuId || isDemoMode || submitting} className="min-h-[44px]">
              <Plus className="h-4 w-4" />
              <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Submitting...' : 'Submit Report'}</span>
            </Button>
          </form>
        </CardContent>
      </Card>
      <ServiceUserContextPanel serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} context={context} loadingContext={loadingContext} hideSelector />
      </CareEntrySheet>
    </div>
  );
}
