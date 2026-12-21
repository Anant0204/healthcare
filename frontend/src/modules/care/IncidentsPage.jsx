import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  completeIncidentDebrief,
  createIncident,
  fetchAuthorisedServiceUsers,
  fetchIncidents,
  fetchServiceUserContext,
  signOffIncident,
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
import { CareEntrySheet, CareHeaderActions, CareRecordView, CareServiceUserBar, careViewColumn, viewFmt } from './CareLayout';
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

const INCIDENT_TYPE_OPTIONS = [
  { value: 'PHYSICAL', label: 'Physical' },
  { value: 'VERBAL', label: 'Verbal' },
  { value: 'MISSING_PERSON', label: 'Missing Person' },
  { value: 'DISCLOSURE', label: 'Disclosure' },
  { value: 'SELF_HARM', label: 'Self-Harm' },
  { value: 'SUBSTANCE_MISUSE', label: 'Substance Misuse' },
  { value: 'PROPERTY_DAMAGE', label: 'Property Damage' },
  { value: 'INFORMATION_ONLY', label: 'Information Only' },
  { value: 'OTHER', label: 'Other' },
];

const INCIDENT_TYPE_LABELS = Object.fromEntries(INCIDENT_TYPE_OPTIONS.map((o) => [o.value, o.label]));

export function IncidentsPage({ mode = 'incidents' }) {
  const cfg = MODE_CONFIG[mode] || MODE_CONFIG.incidents;
  const { hasPermission, isDemoMode } = useAuth();
  const canSignOff = hasPermission('care_plans:review');
  const [serviceUsers, setServiceUsers] = useState([]);
  const [selectedSuId, setSelectedSuId] = useState('');
  const [context, setContext] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);

  const [records, setRecords] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [debriefPendingFilter, setDebriefPendingFilter] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);
  const [pendingDebriefIncident, setPendingDebriefIncident] = useState(null);
  const [debriefTarget, setDebriefTarget] = useState(null);
  const [debriefForm, setDebriefForm] = useState({ debriefNotes: '', debriefLearning: '' });
  const [debriefError, setDebriefError] = useState('');
  const [signOffTarget, setSignOffTarget] = useState(null);
  const [signOffFeedback, setSignOffFeedback] = useState('');
  const [signOffError, setSignOffError] = useState('');

  const [form, setForm] = useState({
    category: cfg.categories[0].value,
    incidentTypes: [],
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

  const loadRecords = async (
    suId = selectedSuId,
    cat = categoryFilter,
    st = statusFilter,
    debriefPending = debriefPendingFilter
  ) => {
    setLoading(true);
    try {
      const res = await fetchIncidents({
        serviceUserId: suId,
        ...(cat ? { category: cat } : { categories: cfg.categories.map((c) => c.value).join(',') }),
        ...(st ? { status: st } : {}),
        ...(debriefPending ? { debriefPending: 'true' } : {}),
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
      loadRecords('', categoryFilter, statusFilter, debriefPendingFilter);
      setContext(null);
      return;
    }
    setLoadingContext(true);
    fetchServiceUserContext(selectedSuId).then(setContext).catch(() => setContext(null)).finally(() => setLoadingContext(false));
    loadRecords(selectedSuId, categoryFilter, statusFilter, debriefPendingFilter);
  }, [selectedSuId, mode, categoryFilter, statusFilter, debriefPendingFilter]);

  const toggleIncidentType = (value) => {
    setForm((prev) => ({
      ...prev,
      incidentTypes: prev.incidentTypes.includes(value)
        ? prev.incidentTypes.filter((t) => t !== value)
        : [...prev.incidentTypes, value],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSuId || isDemoMode || submitting) return;
    if (form.incidentTypes.length === 0) {
      setError('Please select at least one type of incident.');
      return;
    }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = await createIncident({
        serviceUserId: selectedSuId,
        ...form,
        occurredAt: form.occurredAt ? new Date(form.occurredAt).toISOString() : undefined,
        location: form.location || null,
        immediateAction: form.immediateAction || null,
        followUpActions: form.followUpActions || null,
        safeguardingReferralRef: form.safeguardingReferralRef || null,
      });
      const created = res?.data?.record || null;
      setSuccess(`${cfg.title} entry recorded.`);
      setPendingDebriefIncident(created);
      setFormOpen(false);
      setForm((p) => ({
        ...p,
        incidentTypes: [],
        title: '',
        description: '',
        immediateAction: '',
        followUpActions: '',
        safeguardingReferralRef: '',
      }));
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDebriefSubmit = async (e) => {
    e.preventDefault();
    if (!debriefTarget || isDemoMode || submitting) return;
    setSubmitting(true);
    setDebriefError('');
    try {
      await completeIncidentDebrief(debriefTarget.id, debriefForm);
      setSuccess('Staff debrief completed.');
      if (pendingDebriefIncident?.id === debriefTarget.id) {
        setPendingDebriefIncident(null);
      }
      setDebriefTarget(null);
      setDebriefForm({ debriefNotes: '', debriefLearning: '' });
      await loadRecords(selectedSuId);
    } catch (err) {
      setDebriefError(err.message || 'Could not save debrief.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOffSubmit = async (e) => {
    e.preventDefault();
    if (!signOffTarget || isDemoMode || submitting) return;
    setSubmitting(true);
    setSignOffError('');
    try {
      await signOffIncident(signOffTarget.id, { managementFeedback: signOffFeedback });
      setSuccess('Incident signed off and closed.');
      setSignOffTarget(null);
      setSignOffFeedback('');
      await loadRecords(selectedSuId);
    } catch (err) {
      setSignOffError(err.message || 'Could not sign off incident.');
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
    {
      key: 'incidentTypes',
      header: 'Types',
      render: (r) =>
        r.incidentTypes?.length ? (
          <div className="flex flex-wrap gap-1">
            {r.incidentTypes.map((t) => (
              <Badge key={t} variant="neutral">
                {INCIDENT_TYPE_LABELS[t] || t}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-xs text-slate-400">Not recorded</span>
        ),
    },
    { key: 'title', header: 'Title' },
    { key: 'status', header: 'Status', render: (r) => <Badge variant={r.status === 'CLOSED' ? 'teal' : 'neutral'}>{r.status}</Badge> },
    {
      key: 'governance',
      header: 'Debrief & Sign-Off',
      render: (r) => {
        if (!r.debriefAt) {
          return <Badge variant="warning">Debrief pending</Badge>;
        }
        if (!r.signedOffAt) {
          return <Badge variant="neutral">Awaiting sign-off</Badge>;
        }
        const byName = r.signedOffBy
          ? `${r.signedOffBy.firstName} ${r.signedOffBy.lastName}`
          : 'Manager';
        return (
          <Badge variant="teal">
            Signed off by {byName} on {String(r.signedOffAt).slice(0, 10)}
          </Badge>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => {
        if (r.signedOffAt || isDemoMode) return '--';
        return (
          <div className="flex flex-wrap gap-1.5">
            {!r.debriefAt && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setDebriefError('');
                  setDebriefTarget(r);
                  setDebriefForm({ debriefNotes: '', debriefLearning: '' });
                }}
              >
                Complete debrief
              </Button>
            )}
            {r.debriefAt && canSignOff && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSignOffError('');
                  setSignOffTarget(r);
                  setSignOffFeedback('');
                }}
              >
                Sign off
              </Button>
            )}
            {r.status !== 'CLOSED' && (
              <Button size="sm" variant="ghost" onClick={() => handleClose(r)}>
                Close
              </Button>
            )}
          </div>
        );
      },
    },
    careViewColumn(setViewRecord),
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

      {pendingDebriefIncident && !isDemoMode && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="font-semibold">Staff debrief required</p>
            <p className="text-xs text-amber-800">
              Complete the staff reflection debrief for &ldquo;{pendingDebriefIncident.title}&rdquo;.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setDebriefError('');
              setDebriefTarget(pendingDebriefIncident);
              setDebriefForm({ debriefNotes: '', debriefLearning: '' });
            }}
          >
            Complete debrief
          </Button>
        </div>
      )}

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
              variant={categoryFilter === '' && statusFilter === '' && !debriefPendingFilter ? 'default' : 'outline'}
              onClick={() => {
                setCategoryFilter('');
                setStatusFilter('');
                setDebriefPendingFilter(false);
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
                  setDebriefPendingFilter(false);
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
                setDebriefPendingFilter(false);
                setStatusFilter((prev) => (prev === 'OPEN' ? '' : 'OPEN'));
              }}
              className="min-h-[44px]"
            >
              Follow-up Actions (Open)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={debriefPendingFilter ? 'default' : 'outline'}
              onClick={() => {
                setCategoryFilter('');
                setStatusFilter('');
                setDebriefPendingFilter((prev) => !prev);
              }}
              className="min-h-[44px]"
            >
              Debrief pending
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

      <CareRecordView
        record={viewRecord}
        onClose={() => setViewRecord(null)}
        title="Report Details"
        fields={(r) => [
          { label: 'Occurred', value: viewFmt.dateTime(r.occurredAt) },
          { label: 'Category', value: viewFmt.label(r.category) },
          { label: 'Types', value: viewFmt.list(r.incidentTypes) },
          { label: 'Severity', value: viewFmt.label(r.severity) },
          { label: 'Location', value: r.location },
          { label: 'Title', value: r.title },
          { label: 'Description', value: r.description },
          { label: 'Immediate Action', value: r.immediateAction },
          { label: 'Follow-up Actions', value: r.followUpActions },
          { label: 'Referral Ref', value: r.safeguardingReferralRef },
          { label: 'Status', value: viewFmt.label(r.status) },
          { label: 'Recorded By', value: viewFmt.person(r.recordedBy) },
          { label: 'Debrief Notes', value: r.debriefNotes },
          { label: 'Debrief Learning', value: r.debriefLearning },
          { label: 'Debrief By', value: [viewFmt.person(r.debriefBy), viewFmt.dateTime(r.debriefAt)].filter(Boolean).join(' · ') },
          { label: 'Management Feedback', value: r.managementFeedback },
          { label: 'Signed Off By', value: [viewFmt.person(r.signedOffBy), viewFmt.dateTime(r.signedOffAt)].filter(Boolean).join(' · ') },
        ]}
      />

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
                <Input id="inc-loc" maxLength={150} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </FormField>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-navy-900">
                Type of incident <span className="text-red-600">*</span>
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {INCIDENT_TYPE_OPTIONS.map((opt) => {
                  const checked = form.incidentTypes.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-navy-900 hover:bg-slate-100"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleIncidentType(opt.value)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="inc-title" label="Incident Title" hint="At least 3 characters" required>
                <Input id="inc-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} minLength={3} maxLength={150} required />
              </FormField>
              <FormField id="inc-ref" label="Safeguarding / External Referral Ref">
                <Input id="inc-ref" maxLength={100} value={form.safeguardingReferralRef} onChange={(e) => setForm({ ...form, safeguardingReferralRef: e.target.value })} />
              </FormField>
            </div>
            <FormField id="inc-desc" label="Detailed Description" hint="At least 5 characters" required>
              <Textarea id="inc-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} minLength={5} maxLength={4000} required />
            </FormField>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-navy-900">
                Type of incident <span className="text-red-600">*</span>
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {INCIDENT_TYPE_OPTIONS.map((opt) => {
                  const checked = form.incidentTypes.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-navy-900 hover:bg-slate-100"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleIncidentType(opt.value)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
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

      <CareEntrySheet
        open={Boolean(debriefTarget)}
        onClose={() => setDebriefTarget(null)}
        error={debriefError}
        title={debriefTarget ? `Staff Debrief: ${debriefTarget.title}` : 'Staff Debrief'}
      >
        <form onSubmit={handleDebriefSubmit} className="space-y-4">
          <FormField id="debrief-notes" label="What happened & how you felt" hint="At least 5 characters" required>
            <Textarea
              id="debrief-notes"
              rows={3}
              value={debriefForm.debriefNotes}
              onChange={(e) => setDebriefForm((p) => ({ ...p, debriefNotes: e.target.value }))}
              minLength={5}
              maxLength={4000}
              required
            />
          </FormField>
          <FormField id="debrief-learning" label="What you would do differently / learning" hint="At least 5 characters" required>
            <Textarea
              id="debrief-learning"
              rows={3}
              value={debriefForm.debriefLearning}
              onChange={(e) => setDebriefForm((p) => ({ ...p, debriefLearning: e.target.value }))}
              minLength={5}
              maxLength={4000}
              required
            />
          </FormField>
          <Button type="submit" disabled={submitting} className="min-h-[44px]">
            {submitting ? 'Saving...' : 'Complete debrief'}
          </Button>
        </form>
      </CareEntrySheet>

      <CareEntrySheet
        open={Boolean(signOffTarget)}
        onClose={() => setSignOffTarget(null)}
        error={signOffError}
        title={signOffTarget ? `Manager Sign-Off: ${signOffTarget.title}` : 'Manager Sign-Off'}
      >
        <form onSubmit={handleSignOffSubmit} className="space-y-4">
          {signOffTarget && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
              <p className="font-semibold text-navy-900">Staff Debrief Summary</p>
              <p>{signOffTarget.debriefNotes}</p>
              <p className="text-slate-500">Learning: {signOffTarget.debriefLearning}</p>
            </div>
          )}
          <FormField id="signoff-feedback" label="Management feedback" hint="At least 10 characters" required>
            <Textarea
              id="signoff-feedback"
              rows={3}
              value={signOffFeedback}
              onChange={(e) => setSignOffFeedback(e.target.value)}
              minLength={10}
              maxLength={4000}
              required
            />
          </FormField>
          <Button type="submit" disabled={submitting} className="min-h-[44px]">
            {submitting ? 'Signing off...' : 'Sign off & Close'}
          </Button>
        </form>
      </CareEntrySheet>
    </div>
  );
}
