import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarClock, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createAppointment,
  fetchAppointments,
  fetchAuthorisedServiceUsers,
  fetchServiceUserContext,
  updateAppointment,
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

export function AppointmentsPage() {
  const { isDemoMode } = useAuth();
  const [serviceUsers, setServiceUsers] = useState([]);
  const [selectedSuId, setSelectedSuId] = useState('');
  // Records wait for the service user list, so the page doesn't flash every user's records first.
  const [suListLoaded, setSuListLoaded] = useState(false);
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
    title: '',
    appointmentType: 'GP / Health Visit',
    clinicianOrOrg: '',
    location: '',
    startsAt: toLocalDateTimeInput(),
    shareWithFamily: false,
    familyVisibleNote: '',
    internalNote: '',
  });

  useEffect(() => {
    fetchAuthorisedServiceUsers()
      .then((list) => {
        setServiceUsers(list || []);
        if (list?.length > 0) setSelectedSuId(list[0].id);
      })
      .catch((err) => setError(err.message || 'Unable to load service users.'))
      .finally(() => setSuListLoaded(true));
  }, []);

  const loadRecords = async (suId = selectedSuId) => {
    setLoading(true);
    try {
      const res = await fetchAppointments({ serviceUserId: suId, limit: 20 });
      setRecords(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!suListLoaded) return;
    if (!selectedSuId) {
      loadRecords('');
      setContext(null);
      return;
    }
    setLoadingContext(true);
    fetchServiceUserContext(selectedSuId).then(setContext).catch(() => setContext(null)).finally(() => setLoadingContext(false));
    loadRecords(selectedSuId);
  }, [selectedSuId, suListLoaded]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSuId || isDemoMode || submitting) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await createAppointment({
        serviceUserId: selectedSuId,
        ...form,
        startsAt: new Date(form.startsAt).toISOString(),
        clinicianOrOrg: form.clinicianOrOrg || null,
        location: form.location || null,
        familyVisibleNote: form.familyVisibleNote || null,
        internalNote: form.internalNote || null,
      });
      setSuccess('Appointment scheduled.');
      setFormOpen(false);
      setForm((p) => ({ ...p, title: '', clinicianOrOrg: '', location: '', familyVisibleNote: '', internalNote: '' }));
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not schedule appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (row) => {
    if (isDemoMode) return;
    try {
      await updateAppointment(row.id, { status: 'COMPLETED' });
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not update appointment.');
    }
  };

  const columns = [
    { key: 'startsAt', header: 'Date / Time', render: (r) => new Date(r.startsAt).toLocaleString() },
    { key: 'title', header: 'Appointment' },
    { key: 'appointmentType', header: 'Type' },
    { key: 'location', header: 'Location', render: (r) => r.location || '--' },
    { key: 'status', header: 'Status', render: (r) => <Badge variant={r.status === 'COMPLETED' ? 'teal' : 'neutral'}>{r.status}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) =>
        r.status === 'SCHEDULED' && !isDemoMode ? (
          <Button size="sm" variant="outline" onClick={() => handleComplete(r)}>Mark Completed</Button>
        ) : (
          <span>{r.shareWithFamily ? 'Family Visible' : 'Staff Only'}</span>
        ),
    },
    careViewColumn(setViewRecord),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Health Visits & Appointments"
        description="Manage health visits, clinical appointments, outcomes, and authorised Family Portal visibility."
        badge={<Badge variant="teal">Care Module</Badge>}
        actions={<CareHeaderActions onAdd={() => { setError(''); setFormOpen(true); }} addLabel="Add Appointment"><Button variant="outline" size="sm" asChild><Link to="/"><ArrowLeft className="h-4 w-4" /><span>Dashboard</span></Link></Button></CareHeaderActions>}
      />
      {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
      {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}

      <CareServiceUserBar serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} />


      <Card>
        <CardHeader><CardTitle>Scheduled Visits & Appointments</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Loading...</p> : <ResponsiveTable columns={columns} data={records} emptyMessage="No appointments scheduled." />}
        </CardContent>
      </Card>

      <CareRecordView
        record={viewRecord}
        onClose={() => setViewRecord(null)}
        title="Appointment"
        fields={(r) => [
          { label: 'Starts', value: viewFmt.dateTime(r.startsAt) },
          { label: 'Ends', value: viewFmt.dateTime(r.endsAt) },
          { label: 'Appointment', value: r.title },
          { label: 'Type', value: viewFmt.label(r.appointmentType) },
          { label: 'Clinician / Organisation', value: r.clinicianOrOrg },
          { label: 'Location', value: r.location },
          { label: 'Status', value: viewFmt.label(r.status) },
          { label: 'Outcome Notes', value: r.outcomeNotes },
          { label: 'Cancellation Reason', value: r.cancellationReason },
          { label: 'Shared With Family', value: viewFmt.yesNo(r.shareWithFamily) },
          { label: 'Family Note', value: r.familyVisibleNote },
          { label: 'Internal Note', value: r.internalNote },
          { label: 'Recorded By', value: viewFmt.person(r.createdBy || r.recordedBy) },
        ]}
      />

      <CareEntrySheet open={formOpen} onClose={() => setFormOpen(false)} error={error} title="New Appointment">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-indigo-600" /><span>Schedule Appointment / Health Visit</span></CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormField id="ap-title" label="Title" hint="At least 2 characters" required>
                <Input id="ap-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Dental Checkup" minLength={2} maxLength={150} required />
              </FormField>
              <FormField id="ap-type" label="Appointment Type" hint="At least 2 characters" required>
                <Input id="ap-type" value={form.appointmentType} onChange={(e) => setForm({ ...form, appointmentType: e.target.value })} minLength={2} maxLength={80} required />
              </FormField>
              <FormField id="ap-time" label="Starts At" required>
                <Input id="ap-time" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} required />
              </FormField>
              <FormField id="ap-clinician" label="Clinician / Organisation">
                <Input id="ap-clinician" value={form.clinicianOrOrg} onChange={(e) => setForm({ ...form, clinicianOrOrg: e.target.value })} />
              </FormField>
              <FormField id="ap-loc" label="Location">
                <Input id="ap-loc" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </FormField>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="ap-int" label="Internal Staff Note (Never shared with Family)">
                <Textarea id="ap-int" rows={2} value={form.internalNote} onChange={(e) => setForm({ ...form, internalNote: e.target.value })} />
              </FormField>
              <FormField id="ap-fam" label="Family-Visible Note (Only if shared below)">
                <Textarea id="ap-fam" rows={2} value={form.familyVisibleNote} onChange={(e) => setForm({ ...form, familyVisibleNote: e.target.value })} />
              </FormField>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.shareWithFamily} onChange={(e) => setForm({ ...form, shareWithFamily: e.target.checked })} className="rounded border-slate-300" />
              <span>Share this appointment with authorised Family Portal links</span>
            </label>
            <div>
              <Button type="submit" disabled={!selectedSuId || isDemoMode || submitting}>
                <Plus className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Saving...' : 'Schedule Appointment'}</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <ServiceUserContextPanel serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} context={context} loadingContext={loadingContext}  hideSelector />
      </CareEntrySheet>
    </div>
  );
}
