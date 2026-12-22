import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Stethoscope, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createClinicalObservation,
  fetchAuthorisedServiceUsers,
  fetchClinicalObservations,
  fetchServiceUserContext,
} from '@/services/careService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
  clinical: {
    title: 'Clinical Care',
    description: 'Health observations, physical & mental health monitoring, presentation changes, and clinical communications.',
    categories: [
      { value: 'HEALTH_OBSERVATION', label: 'Health Observation' },
      { value: 'PHYSICAL_HEALTH', label: 'Physical Health Monitoring' },
      { value: 'MENTAL_HEALTH', label: 'Mental Health Observation' },
      { value: 'PRESENTATION_CHANGE', label: 'Changes in Presentation' },
      { value: 'CLINICAL_COMMS', label: 'Professional Communication' },
    ],
  },
  recordings: {
    title: 'Health Recordings',
    description: 'Structured vital signs, physiological recordings, and ongoing health tracking.',
    categories: [
      { value: 'HEALTH_OBSERVATION', label: 'Health Observation / Vitals' },
      { value: 'PHYSICAL_HEALTH', label: 'Physical Health Recording' },
    ],
  },
  'mental-health': {
    title: 'Mental Health & Wellbeing',
    description: 'Mental health observations, mood tracking, and emotional wellbeing monitoring.',
    categories: [
      { value: 'MENTAL_HEALTH', label: 'Mental Health Observation' },
      { value: 'WELLBEING_MONITORING', label: 'Wellbeing Monitoring' },
      { value: 'PRESENTATION_CHANGE', label: 'Changes in Presentation' },
    ],
  },
};

export function ClinicalObservationsPage({ mode = 'clinical' }) {
  const cfg = MODE_CONFIG[mode] || MODE_CONFIG.clinical;
  const { isDemoMode } = useAuth();
  const [serviceUsers, setServiceUsers] = useState([]);
  const [selectedSuId, setSelectedSuId] = useState('');
  // Records wait for the service user list, so the page doesn't flash every user's records first.
  const [suListLoaded, setSuListLoaded] = useState(false);
  const [context, setContext] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);

  const [records, setRecords] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  const [form, setForm] = useState({
    category: cfg.categories[0].value,
    recordedAt: toLocalDateTimeInput(),
    title: '',
    temperatureC: '',
    pulseBpm: '',
    bloodPressure: '',
    oxygenSatPct: '',
    moodScore: '',
    observationNotes: '',
    followUpRequired: false,
    followUpNotes: '',
  });

  useEffect(() => {
    setCategoryFilter('');
    setForm((p) => ({ ...p, category: cfg.categories[0].value }));
  }, [mode]);

  useEffect(() => {
    fetchAuthorisedServiceUsers()
      .then((list) => {
        setServiceUsers(list || []);
        if (list?.length > 0) setSelectedSuId(list[0].id);
      })
      .catch((err) => setError(err.message || 'Unable to load service users.'))
      .finally(() => setSuListLoaded(true));
  }, []);

  const loadRecords = async (suId = selectedSuId, catFilter = categoryFilter) => {
    setLoading(true);
    try {
      const res = await fetchClinicalObservations({
        serviceUserId: suId,
        ...(catFilter ? { category: catFilter } : { categories: cfg.categories.map((c) => c.value).join(',') }),
        limit: 20,
      });
      setRecords(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load observations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!suListLoaded) return;
    if (!selectedSuId) {
      loadRecords('', categoryFilter);
      setContext(null);
      return;
    }
    setLoadingContext(true);
    fetchServiceUserContext(selectedSuId)
      .then(setContext)
      .catch(() => setContext(null))
      .finally(() => setLoadingContext(false));
    loadRecords(selectedSuId, categoryFilter);
  }, [selectedSuId, mode, categoryFilter, suListLoaded]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSuId || isDemoMode || submitting) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await createClinicalObservation({
        serviceUserId: selectedSuId,
        category: form.category,
        recordedAt: form.recordedAt ? new Date(form.recordedAt).toISOString() : undefined,
        title: form.title,
        temperatureC: form.temperatureC !== '' ? Number(form.temperatureC) : null,
        pulseBpm: form.pulseBpm !== '' ? Number(form.pulseBpm) : null,
        bloodPressure: form.bloodPressure || null,
        oxygenSatPct: form.oxygenSatPct !== '' ? Number(form.oxygenSatPct) : null,
        moodScore: form.moodScore !== '' ? Number(form.moodScore) : null,
        observationNotes: form.observationNotes,
        followUpRequired: form.followUpRequired,
        followUpNotes: form.followUpNotes || null,
      });
      setSuccess('Observation recorded.');
      setFormOpen(false);
      setForm((p) => ({
        ...p,
        title: '',
        temperatureC: '',
        pulseBpm: '',
        bloodPressure: '',
        oxygenSatPct: '',
        moodScore: '',
        observationNotes: '',
        followUpRequired: false,
        followUpNotes: '',
      }));
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not record observation.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: 'recordedAt', header: 'Date / Time', render: (r) => new Date(r.recordedAt).toLocaleString() },
    { key: 'category', header: 'Category', render: (r) => <Badge variant="teal">{r.category.replace(/_/g, ' ')}</Badge> },
    { key: 'title', header: 'Title' },
    {
      key: 'vitals',
      header: 'Vitals / Mood',
      render: (r) => {
        const parts = [];
        if (r.temperatureC != null) parts.push(`${r.temperatureC}°C`);
        if (r.pulseBpm != null) parts.push(`HR ${r.pulseBpm}`);
        if (r.bloodPressure) parts.push(`BP ${r.bloodPressure}`);
        if (r.oxygenSatPct != null) parts.push(`SpO2 ${r.oxygenSatPct}%`);
        if (r.moodScore != null) parts.push(`Mood ${r.moodScore}/10`);
        return parts.length ? parts.join(' · ') : '--';
      },
    },
    {
      key: 'followUpRequired',
      header: 'Follow-up',
      render: (r) => (r.followUpRequired ? <Badge variant="warning">Required</Badge> : <Badge variant="neutral">None</Badge>),
    },
    { key: 'recordedBy', header: 'Recorded By', render: (r) => `${r.recordedBy?.firstName || ''} ${r.recordedBy?.lastName || ''}` },
    careViewColumn(setViewRecord),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={cfg.title}
        description={cfg.description}
        badge={<Badge variant="teal">Clinical Module</Badge>}
        actions={<CareHeaderActions onAdd={() => { setError(''); setForm((p) => ({ ...p, recordedAt: toLocalDateTimeInput() })); setFormOpen(true); }} addLabel="Add Observation"><div className="flex items-center gap-2">
            {mode === 'clinical' && (
              <Button variant="outline" size="sm" asChild>
                <Link to="/care/appointments">Clinical Appointments</Link>
              </Button>
            )}
            <Button variant="outline" size="sm" asChild>
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
                <span>Dashboard</span>
              </Link>
            </Button>
          </div></CareHeaderActions>}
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

      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:w-72">
            <FormField id="co-su-top" label="Service User">
              <Select id="co-su-top" value={selectedSuId} onChange={(e) => setSelectedSuId(e.target.value)}>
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
              variant={categoryFilter === '' ? 'default' : 'outline'}
              onClick={() => setCategoryFilter('')}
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
                  setCategoryFilter(c.value);
                  setForm((p) => ({ ...p, category: c.value }));
                }}
                className="min-h-[44px]"
              >
                {c.label}
              </Button>
            ))}
            {mode === 'clinical' && (
              <Button type="button" size="sm" variant="outline" asChild className="min-h-[44px]">
                <Link to="/care/appointments">Clinical Appointments</Link>
              </Button>
            )}
          </div>
        </div>
      </div>



      <Card>
        <CardHeader>
          <CardTitle>{cfg.title} History</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading history...</p>
          ) : (
            <ResponsiveTable columns={columns} data={records} emptyMessage="No observations recorded yet." />
          )}
        </CardContent>
      </Card>

      <CareRecordView
        record={viewRecord}
        onClose={() => setViewRecord(null)}
        title="Observation Record"
        fields={(r) => [
          { label: 'Date / Time', value: viewFmt.dateTime(r.recordedAt) },
          { label: 'Category', value: viewFmt.label(r.category) },
          { label: 'Title', value: r.title },
          { label: 'Temperature (°C)', value: r.temperatureC },
          { label: 'Pulse (bpm)', value: r.pulseBpm },
          { label: 'Blood Pressure', value: r.bloodPressure },
          { label: 'Respiratory Rate', value: r.respiratoryRate },
          { label: 'Oxygen Saturation (%)', value: r.oxygenSatPct },
          { label: 'Blood Glucose', value: r.bloodGlucose },
          { label: 'Mood Score (1-10)', value: r.moodScore },
          { label: 'Observation Notes', value: r.observationNotes },
          { label: 'Follow-up Required', value: viewFmt.yesNo(r.followUpRequired) },
          { label: 'Follow-up Notes', value: r.followUpNotes },
          { label: 'Recorded By', value: viewFmt.person(r.recordedBy) },
        ]}
      />

      <CareEntrySheet open={formOpen} onClose={() => setFormOpen(false)} error={error} title="New Observation">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Stethoscope className="h-4 w-4 text-sky-600" />
            <span>Record {cfg.title} Entry</span>
          </CardTitle>
          <CardDescription>Saved directly against the selected Service User.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormField id="co-cat" label="Category" required>
                <Select id="co-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {cfg.categories.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </Select>
              </FormField>
              <FormField id="co-time" label="Recorded At" required>
                <Input id="co-time" type="datetime-local" value={form.recordedAt} onChange={(e) => setForm({ ...form, recordedAt: e.target.value })} required />
              </FormField>
              <FormField id="co-title" label="Summary Title" hint="At least 2 characters" required>
                <Input id="co-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Morning observations" minLength={2} maxLength={150} required />
              </FormField>
              <FormField id="co-temp" label="Temp (°C)">
                <Input id="co-temp" type="number" step="0.1" value={form.temperatureC} onChange={(e) => setForm({ ...form, temperatureC: e.target.value })} placeholder="36.8" />
              </FormField>
              <FormField id="co-pulse" label="Pulse (bpm)">
                <Input id="co-pulse" type="number" value={form.pulseBpm} onChange={(e) => setForm({ ...form, pulseBpm: e.target.value })} placeholder="72" />
              </FormField>
              <FormField id="co-bp" label="Blood Pressure">
                <Input id="co-bp" value={form.bloodPressure} onChange={(e) => setForm({ ...form, bloodPressure: e.target.value })} placeholder="120/80" />
              </FormField>
              <FormField id="co-spo2" label="SpO2 (%)">
                <Input id="co-spo2" type="number" value={form.oxygenSatPct} onChange={(e) => setForm({ ...form, oxygenSatPct: e.target.value })} placeholder="98" />
              </FormField>
              <FormField id="co-mood" label="Mood / Wellbeing (1–10)">
                <Input id="co-mood" type="number" min="1" max="10" value={form.moodScore} onChange={(e) => setForm({ ...form, moodScore: e.target.value })} placeholder="7" />
              </FormField>
            </div>

            <FormField id="co-notes" label="Observation Notes" hint="At least 3 characters" required>
              <Textarea id="co-notes" rows={3} value={form.observationNotes} onChange={(e) => setForm({ ...form, observationNotes: e.target.value })} minLength={3} maxLength={4000} required />
            </FormField>

            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.followUpRequired} onChange={(e) => setForm({ ...form, followUpRequired: e.target.checked })} className="rounded border-slate-300" />
              <span>Clinical / GP follow-up required</span>
            </label>

            {form.followUpRequired && (
              <FormField id="co-fu" label="Follow-up Details">
                <Input id="co-fu" value={form.followUpNotes} onChange={(e) => setForm({ ...form, followUpNotes: e.target.value })} placeholder="Specify required escalation or clinician contact" />
              </FormField>
            )}

            <div>
              <Button type="submit" disabled={!selectedSuId || isDemoMode || submitting} className="min-h-[44px]">
                <Plus className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Saving...' : 'Save Observation'}</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <ServiceUserContextPanel
        serviceUsers={serviceUsers}
        selectedId={selectedSuId}
        onSelect={setSelectedSuId}
        context={context}
        loadingContext={loadingContext}
        hideSelector
      />
      </CareEntrySheet>
    </div>
  );
}
