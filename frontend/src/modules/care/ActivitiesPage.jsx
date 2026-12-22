import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Sparkles, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createActivity,
  fetchActivities,
  fetchAuthorisedServiceUsers,
  fetchServiceUserContext,
  updateActivityVisibility,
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

export function ActivitiesPage() {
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
    category: 'Social Event',
    engagementLevel: 'HIGH',
    occurredAt: toLocalDateTimeInput(),
    visibility: 'STAFF_ONLY',
    description: '',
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
      const res = await fetchActivities({ serviceUserId: suId, limit: 20 });
      setRecords(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load activities.');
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
      await createActivity({
        serviceUserId: selectedSuId,
        ...form,
        occurredAt: form.occurredAt ? new Date(form.occurredAt).toISOString() : undefined,
        description: form.description || null,
      });
      setSuccess('Activity record saved.');
      setFormOpen(false);
      setForm((p) => ({ ...p, title: '', description: '' }));
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not save activity.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleVisibility = async (row) => {
    if (isDemoMode) return;
    const next = row.visibility === 'AUTHORISED_FAMILY' ? 'STAFF_ONLY' : 'AUTHORISED_FAMILY';
    try {
      await updateActivityVisibility(row.id, next);
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not update visibility.');
    }
  };

  const columns = [
    { key: 'occurredAt', header: 'Date / Time', render: (r) => new Date(r.occurredAt).toLocaleString() },
    { key: 'title', header: 'Activity' },
    { key: 'category', header: 'Category' },
    { key: 'engagementLevel', header: 'Engagement', render: (r) => r.engagementLevel || '--' },
    {
      key: 'visibility',
      header: 'Family Sharing',
      render: (r) => (
        <Button size="sm" variant="outline" disabled={isDemoMode} onClick={() => toggleVisibility(r)}>
          {r.visibility === 'AUTHORISED_FAMILY' ? 'Shared with Family' : 'Staff Only'}
        </Button>
      ),
    },
    careViewColumn(setViewRecord),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activities & Social Engagement"
        description="Record activities, social events, engagement levels, and control Family Portal sharing."
        badge={<Badge variant="teal">Care Module</Badge>}
        actions={<CareHeaderActions onAdd={() => { setError(''); setForm((p) => ({ ...p, occurredAt: toLocalDateTimeInput() })); setFormOpen(true); }} addLabel="Add Activity"><Button variant="outline" size="sm" asChild><Link to="/"><ArrowLeft className="h-4 w-4" /><span>Dashboard</span></Link></Button></CareHeaderActions>}
      />
      {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
      {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}

      <CareServiceUserBar serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} />


      <Card>
        <CardHeader><CardTitle>Activities & Engagement History</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Loading...</p> : <ResponsiveTable columns={columns} data={records} emptyMessage="No activities recorded yet." />}
        </CardContent>
      </Card>

      <CareRecordView
        record={viewRecord}
        onClose={() => setViewRecord(null)}
        title="Activity Record"
        fields={(r) => [
          { label: 'Date / Time', value: viewFmt.dateTime(r.occurredAt) },
          { label: 'Activity', value: r.title },
          { label: 'Category', value: viewFmt.label(r.category) },
          { label: 'Description', value: r.description },
          { label: 'Engagement', value: viewFmt.label(r.engagementLevel) },
          { label: 'Family Sharing', value: viewFmt.label(r.visibility) },
          { label: 'Recorded By', value: viewFmt.person(r.createdBy || r.recordedBy) },
        ]}
      />

      <CareEntrySheet open={formOpen} onClose={() => setFormOpen(false)} error={error} title="New Activity">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-amber-500" /><span>Record Activity / Social Event</span></CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField id="act-title" label="Activity Title" hint="At least 2 characters" required>
                <Input id="act-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Afternoon garden walk" minLength={2} maxLength={150} required />
              </FormField>
              <FormField id="act-cat" label="Category" hint="At least 2 characters" required>
                <Input id="act-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} minLength={2} maxLength={80} required />
              </FormField>
              <FormField id="act-eng" label="Engagement">
                <Select id="act-eng" value={form.engagementLevel} onChange={(e) => setForm({ ...form, engagementLevel: e.target.value })}>
                  <option value="HIGH">High</option>
                  <option value="MODERATE">Moderate</option>
                  <option value="LOW">Low</option>
                  <option value="DECLINED">Declined</option>
                </Select>
              </FormField>
              <FormField id="act-time" label="Occurred At" required>
                <Input id="act-time" type="datetime-local" value={form.occurredAt} onChange={(e) => setForm({ ...form, occurredAt: e.target.value })} required />
              </FormField>
            </div>
            <FormField id="act-vis" label="Family Portal Visibility">
              <Select id="act-vis" value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
                <option value="STAFF_ONLY">Staff Only (Default)</option>
                <option value="AUTHORISED_FAMILY">Share with Authorised Family</option>
              </Select>
            </FormField>
            <FormField id="act-desc" label="Description & Observations">
              <Textarea id="act-desc" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </FormField>
            <Button type="submit" disabled={!selectedSuId || isDemoMode || submitting}>
              <Plus className="h-4 w-4" />
              <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Saving...' : 'Save Activity'}</span>
            </Button>
          </form>
        </CardContent>
      </Card>
      <ServiceUserContextPanel serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} context={context} loadingContext={loadingContext}  hideSelector />
      </CareEntrySheet>
    </div>
  );
}
