import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bath, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createPersonalCare,
  fetchAuthorisedServiceUsers,
  fetchPersonalCare,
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

const SUPPORT_TYPES = [
  { value: 'PERSONAL_CARE', label: 'Personal Care Record' },
  { value: 'HYGIENE_SUPPORT', label: 'Hygiene Support' },
  { value: 'DAILY_LIVING_ACTIVITY', label: 'Daily Living Activity' },
  { value: 'INDEPENDENCE_MONITORING', label: 'Independence Monitoring' },
];

export function PersonalCarePage() {
  const { isDemoMode } = useAuth();
  const [serviceUsers, setServiceUsers] = useState([]);
  const [selectedSuId, setSelectedSuId] = useState('');
  // Records wait for the service user list, so the page doesn't flash every user's records first.
  const [suListLoaded, setSuListLoaded] = useState(false);
  const [context, setContext] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);

  const [records, setRecords] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  const [form, setForm] = useState({
    supportType: 'PERSONAL_CARE',
    recordedAt: toLocalDateTimeInput(),
    assistanceLevel: 'ASSISTED',
    dignityChecked: true,
    independenceNotes: '',
    notes: '',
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

  const loadRecords = async (suId = selectedSuId, sType = typeFilter) => {
    setLoading(true);
    try {
      const res = await fetchPersonalCare({ serviceUserId: suId, supportType: sType, limit: 20 });
      setRecords(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load personal care records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!suListLoaded) return;
    if (!selectedSuId) {
      loadRecords('', typeFilter);
      setContext(null);
      return;
    }
    setLoadingContext(true);
    fetchServiceUserContext(selectedSuId).then(setContext).catch(() => setContext(null)).finally(() => setLoadingContext(false));
    loadRecords(selectedSuId, typeFilter);
  }, [selectedSuId, typeFilter, suListLoaded]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSuId || isDemoMode || submitting) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await createPersonalCare({
        serviceUserId: selectedSuId,
        ...form,
        recordedAt: form.recordedAt ? new Date(form.recordedAt).toISOString() : undefined,
        independenceNotes: form.independenceNotes || null,
      });
      setSuccess('Personal care record saved.');
      setFormOpen(false);
      setForm((p) => ({ ...p, independenceNotes: '', notes: '' }));
      await loadRecords(selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not save personal care record.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: 'recordedAt', header: 'Date / Time', render: (r) => new Date(r.recordedAt).toLocaleString() },
    { key: 'supportType', header: 'Type', render: (r) => <Badge variant="teal">{r.supportType.replace(/_/g, ' ')}</Badge> },
    { key: 'assistanceLevel', header: 'Assistance', render: (r) => r.assistanceLevel.replace(/_/g, ' ') },
    { key: 'notes', header: 'Notes' },
    { key: 'recordedBy', header: 'Staff', render: (r) => `${r.recordedBy?.firstName || ''} ${r.recordedBy?.lastName || ''}` },
    careViewColumn(setViewRecord),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personal Care"
        description="Personal care records, hygiene support, daily living activities, and independence monitoring."
        badge={<Badge variant="teal">Care Module</Badge>}
        actions={<CareHeaderActions onAdd={() => { setError(''); setForm((p) => ({ ...p, recordedAt: toLocalDateTimeInput() })); setFormOpen(true); }} addLabel="Add Record"><Button variant="outline" size="sm" asChild>
            <Link to="/"><ArrowLeft className="h-4 w-4" /><span>Dashboard</span></Link>
          </Button></CareHeaderActions>}
      />
      {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
      {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}

      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:w-72">
            <FormField id="pc-su-top" label="Service User">
              <Select id="pc-su-top" value={selectedSuId} onChange={(e) => setSelectedSuId(e.target.value)}>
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
              variant={typeFilter === '' ? 'default' : 'outline'}
              onClick={() => setTypeFilter('')}
              className="min-h-[44px]"
            >
              All
            </Button>
            {SUPPORT_TYPES.map((t) => (
              <Button
                key={t.value}
                type="button"
                size="sm"
                variant={typeFilter === t.value ? 'default' : 'outline'}
                onClick={() => {
                  setTypeFilter(t.value);
                  setForm((p) => ({ ...p, supportType: t.value }));
                }}
                className="min-h-[44px]"
              >
                {t.label}
              </Button>
            ))}
          </div>
        </div>
      </div>



      <Card>
        <CardHeader><CardTitle>Personal Care History</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-slate-500">Loading...</p> : <ResponsiveTable columns={columns} data={records} emptyMessage="No personal care records yet." />}
        </CardContent>
      </Card>

      <CareRecordView
        record={viewRecord}
        onClose={() => setViewRecord(null)}
        title="Personal Care Record"
        fields={(r) => [
          { label: 'Date / Time', value: viewFmt.dateTime(r.recordedAt) },
          { label: 'Support Type', value: viewFmt.label(r.supportType) },
          { label: 'Assistance Level', value: viewFmt.label(r.assistanceLevel) },
          { label: 'Dignity Checked', value: viewFmt.yesNo(r.dignityChecked) },
          { label: 'Independence Notes', value: r.independenceNotes },
          { label: 'Notes', value: r.notes },
          { label: 'Recorded By', value: viewFmt.person(r.recordedBy) },
        ]}
      />

      <CareEntrySheet open={formOpen} onClose={() => setFormOpen(false)} error={error} title="New Personal Care Record">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Bath className="h-4 w-4 text-cyan-600" /><span>Record Personal Care Support</span></CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField id="pc-type" label="Support Type" required>
                <Select id="pc-type" value={form.supportType} onChange={(e) => setForm({ ...form, supportType: e.target.value })}>
                  {SUPPORT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
              </FormField>
              <FormField id="pc-time" label="Recorded At" required>
                <Input id="pc-time" type="datetime-local" value={form.recordedAt} onChange={(e) => setForm({ ...form, recordedAt: e.target.value })} required />
              </FormField>
              <FormField id="pc-level" label="Assistance Level" required>
                <Select id="pc-level" value={form.assistanceLevel} onChange={(e) => setForm({ ...form, assistanceLevel: e.target.value })}>
                  <option value="INDEPENDENT">Independent</option>
                  <option value="PROMPTED">Prompted</option>
                  <option value="ASSISTED">Assisted</option>
                  <option value="FULL_SUPPORT">Full Support</option>
                </Select>
              </FormField>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="pc-ind" label="Independence Monitoring Notes">
                <Textarea id="pc-ind" rows={2} value={form.independenceNotes} onChange={(e) => setForm({ ...form, independenceNotes: e.target.value })} />
              </FormField>
              <FormField id="pc-notes" label="Support & Hygiene Notes" hint="At least 3 characters" required>
                <Textarea id="pc-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} minLength={3} maxLength={2000} required />
              </FormField>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.dignityChecked} onChange={(e) => setForm({ ...form, dignityChecked: e.target.checked })} className="rounded border-slate-300" />
              <span>Privacy, dignity & consent respected throughout care</span>
            </label>
            <div>
              <Button type="submit" disabled={!selectedSuId || isDemoMode || submitting} className="min-h-[44px]">
                <Plus className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Saving...' : 'Save Personal Care'}</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <ServiceUserContextPanel serviceUsers={serviceUsers} selectedId={selectedSuId} onSelect={setSelectedSuId} context={context} loadingContext={loadingContext} hideSelector />
      </CareEntrySheet>
    </div>
  );
}
