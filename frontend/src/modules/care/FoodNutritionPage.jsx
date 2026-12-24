import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Utensils, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createFoodNutrition,
  fetchAuthorisedServiceUsers,
  fetchFoodNutrition,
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

const LOGS = [
  { value: 'FOOD', label: 'Food', empty: 'No food entries yet.' },
  { value: 'FLUID', label: 'Fluid', empty: 'No fluid entries yet.' },
  { value: 'WEIGHT', label: 'Weight', empty: 'No weight entries yet.' },
];

const FOOD_TYPES = [
  { value: 'MEAL_RECORD', label: 'Meal Record' },
  { value: 'NUTRITION_MONITORING', label: 'Nutrition Monitoring' },
  { value: 'DIETARY_REQUIREMENT', label: 'Dietary Requirement' },
];

// Only the fields that belong to the open log are sent, so one entry never lands in two logs.
function logFields(log, form) {
  if (log === 'FLUID') {
    return {
      recordType: 'FOOD_FLUID_CHART',
      mealType: 'FLUID',
      foodItems: form.foodItems || null,
      fluidMl: Number(form.fluidMl),
    };
  }
  if (log === 'WEIGHT') {
    return {
      recordType: 'WEIGHT_MONITORING',
      weightKg: Number(form.weightKg),
      bmi: form.bmi !== '' ? Number(form.bmi) : null,
    };
  }
  return {
    recordType: form.recordType,
    mealType: form.mealType || null,
    foodItems: form.foodItems || null,
    intakeAmount: form.intakeAmount || null,
    dietaryNotes: form.dietaryNotes || null,
  };
}

export function FoodNutritionPage() {
  const { isDemoMode } = useAuth();
  const [serviceUsers, setServiceUsers] = useState([]);
  const [selectedSuId, setSelectedSuId] = useState('');
  // Records wait for the service user list, so the page doesn't flash every user's records first.
  const [suListLoaded, setSuListLoaded] = useState(false);
  const [context, setContext] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);

  const [records, setRecords] = useState([]);
  const [log, setLog] = useState('FOOD');
  const latestLoad = useRef(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  const [form, setForm] = useState({
    recordType: 'MEAL_RECORD',
    recordedAt: toLocalDateTimeInput(),
    mealType: 'LUNCH',
    foodItems: '',
    intakeAmount: 'ALL',
    fluidMl: '',
    weightKg: '',
    bmi: '',
    dietaryNotes: '',
    carePlanId: '',
    riskAssessmentId: '',
    concernFlag: false,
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

  const loadRecords = async (suId = selectedSuId, activeLog = log) => {
    const loadId = (latestLoad.current += 1);
    setLoading(true);
    try {
      const res = await fetchFoodNutrition({ serviceUserId: suId, log: activeLog, limit: 20 });
      if (loadId === latestLoad.current) setRecords(res.data || []);
    } catch (err) {
      if (loadId !== latestLoad.current) return;
      setRecords([]);
      setError(err.message || 'Unable to load food & nutrition records.');
    } finally {
      if (loadId === latestLoad.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!suListLoaded) return;
    if (!selectedSuId) {
      loadRecords('', log);
      setContext(null);
      return;
    }
    setLoadingContext(true);
    fetchServiceUserContext(selectedSuId)
      .then(setContext)
      .catch(() => setContext(null))
      .finally(() => setLoadingContext(false));
    loadRecords(selectedSuId, log);
  }, [selectedSuId, log, suListLoaded]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSuId || isDemoMode || submitting) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await createFoodNutrition({
        serviceUserId: selectedSuId,
        recordedAt: form.recordedAt ? new Date(form.recordedAt).toISOString() : undefined,
        ...logFields(log, form),
        carePlanId: form.carePlanId || null,
        riskAssessmentId: form.riskAssessmentId || null,
        concernFlag: form.concernFlag,
        notes: form.notes || null,
      });
      setSuccess(`${activeLog.label} entry saved.`);
      setFormOpen(false);
      setForm((p) => ({ ...p, foodItems: '', fluidMl: '', weightKg: '', bmi: '', dietaryNotes: '', notes: '', concernFlag: false }));
      await loadRecords(selectedSuId, log);
    } catch (err) {
      setError(err.message || 'Could not save food & nutrition record.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeLog = LOGS.find((l) => l.value === log);

  const columns = [
    { key: 'recordedAt', header: 'Date / Time', render: (r) => new Date(r.recordedAt).toLocaleString() },
    {
      key: 'recordType',
      header: 'Type',
      render: (r) => <Badge variant="teal">{r.recordType.replace(/_/g, ' ')}</Badge>,
    },
    {
      key: 'details',
      header: 'Details',
      render: (r) => (
        <div className="text-xs space-y-0.5">
          {r.mealType && <span className="font-medium">{r.mealType}: </span>}
          {r.foodItems && <span>{r.foodItems} </span>}
          {r.fluidMl != null && <span className="text-sky-700 font-medium">({r.fluidMl} ml) </span>}
          {r.weightKg != null && <span className="text-emerald-700 font-medium">Weight: {r.weightKg} kg </span>}
          {r.dietaryNotes && <p className="text-slate-500">{r.dietaryNotes}</p>}
        </div>
      ),
    },
    {
      key: 'concernFlag',
      header: 'Flag',
      render: (r) => (r.concernFlag ? <Badge variant="danger">Concern</Badge> : <Badge variant="neutral">Normal</Badge>),
    },
    { key: 'recordedBy', header: 'Recorded By', render: (r) => `${r.recordedBy?.firstName || ''} ${r.recordedBy?.lastName || ''}` },
    careViewColumn(setViewRecord),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Food, Fluid & Weight"
        description="Separate food, fluid, and weight logs for each service user."
        badge={<Badge variant="teal">Care Module</Badge>}
        actions={<CareHeaderActions onAdd={() => { setError(''); setForm((p) => ({ ...p, recordedAt: toLocalDateTimeInput() })); setFormOpen(true); }} addLabel={`Add ${activeLog.label} Entry`}><Button variant="outline" size="sm" asChild>
            <Link to="/">
              <ArrowLeft className="h-4 w-4" />
              <span>Dashboard</span>
            </Link>
          </Button></CareHeaderActions>}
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
            <FormField id="fn-su-top" label="Service User">
              <Select id="fn-su-top" value={selectedSuId} onChange={(e) => setSelectedSuId(e.target.value)}>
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
            {LOGS.map((l) => (
              <Button
                key={l.value}
                type="button"
                size="sm"
                variant={log === l.value ? 'default' : 'outline'}
                aria-pressed={log === l.value}
                onClick={() => setLog(l.value)}
                className="min-h-[44px]"
              >
                {l.label} Log
              </Button>
            ))}
          </div>
        </div>
      </div>



      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{activeLog.label} Log</CardTitle>
            <CardDescription>Filtered to the selected Service User.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading history...</p>
          ) : (
            <ResponsiveTable columns={columns} data={records} emptyMessage={activeLog.empty} />
          )}
        </CardContent>
      </Card>

      <CareRecordView
        record={viewRecord}
        onClose={() => setViewRecord(null)}
        title={`${activeLog.label} Entry`}
        fields={(r) => [
          { label: 'Date / Time', value: viewFmt.dateTime(r.recordedAt) },
          { label: 'Record Type', value: viewFmt.label(r.recordType) },
          { label: 'Meal', value: r.mealType },
          { label: 'Food Items', value: r.foodItems },
          { label: 'Amount Eaten', value: r.intakeAmount },
          { label: 'Fluid (ml)', value: r.fluidMl },
          { label: 'Weight (kg)', value: r.weightKg },
          { label: 'BMI', value: r.bmi },
          { label: 'Dietary Notes', value: r.dietaryNotes },
          { label: 'Notes', value: r.notes },
          { label: 'Concern', value: viewFmt.yesNo(r.concernFlag) },
          { label: 'Recorded By', value: viewFmt.person(r.recordedBy) },
        ]}
      />

      <CareEntrySheet open={formOpen} onClose={() => setFormOpen(false)} error={error} title={`New ${activeLog.label} Entry`}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Utensils className="h-4 w-4 text-emerald-600" />
            <span>Record {activeLog.label} Entry</span>
          </CardTitle>
          <CardDescription>Links directly to the selected Service User and optional Care Plan / Risk Assessment.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {log === 'FOOD' && (
                <FormField id="fn-type" label="Record Type" required>
                  <Select id="fn-type" value={form.recordType} onChange={(e) => setForm({ ...form, recordType: e.target.value })}>
                    {FOOD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </Select>
                </FormField>
              )}
              <FormField id="fn-time" label="Recorded At" required>
                <Input id="fn-time" type="datetime-local" value={form.recordedAt} onChange={(e) => setForm({ ...form, recordedAt: e.target.value })} required />
              </FormField>
              {log === 'FOOD' && (
                <FormField id="fn-meal" label="Meal / Slot">
                  <Select id="fn-meal" value={form.mealType} onChange={(e) => setForm({ ...form, mealType: e.target.value })}>
                    <option value="BREAKFAST">Breakfast</option>
                    <option value="LUNCH">Lunch</option>
                    <option value="DINNER">Dinner</option>
                    <option value="SNACK">Snack</option>
                  </Select>
                </FormField>
              )}
              {log === 'FOOD' && (
                <FormField id="fn-intake" label="Intake Amount">
                  <Select id="fn-intake" value={form.intakeAmount} onChange={(e) => setForm({ ...form, intakeAmount: e.target.value })}>
                    <option value="ALL">All (100%)</option>
                    <option value="MOST">Most (75%)</option>
                    <option value="HALF">Half (50%)</option>
                    <option value="QUARTER">Quarter (25%)</option>
                    <option value="NONE">None / Refused</option>
                  </Select>
                </FormField>
              )}
              {log !== 'WEIGHT' && (
                <FormField id="fn-food" label={log === 'FLUID' ? 'Drink' : 'Food Items'}>
                  <Input id="fn-food" value={form.foodItems} onChange={(e) => setForm({ ...form, foodItems: e.target.value })} placeholder={log === 'FLUID' ? 'e.g. Tea' : 'e.g. Porridge'} />
                </FormField>
              )}
              {log === 'FLUID' && (
                <FormField id="fn-fluid" label="Fluid (ml)" required>
                  <Input id="fn-fluid" type="number" min="1" value={form.fluidMl} onChange={(e) => setForm({ ...form, fluidMl: e.target.value })} placeholder="e.g. 250" required />
                </FormField>
              )}
              {log === 'WEIGHT' && (
                <FormField id="fn-weight" label="Weight (kg)" required>
                  <Input id="fn-weight" type="number" step="0.1" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} placeholder="e.g. 68.5" required />
                </FormField>
              )}
              {log === 'WEIGHT' && (
                <FormField id="fn-bmi" label="BMI">
                  <Input id="fn-bmi" type="number" step="0.1" value={form.bmi} onChange={(e) => setForm({ ...form, bmi: e.target.value })} placeholder="e.g. 22.4" />
                </FormField>
              )}
              {context?.carePlans?.length > 0 && (
                <FormField id="fn-cp" label="Linked Care Plan">
                  <Select id="fn-cp" value={form.carePlanId} onChange={(e) => setForm({ ...form, carePlanId: e.target.value })}>
                    <option value="">None</option>
                    {context.carePlans.map((cp) => (
                      <option key={cp.id} value={cp.id}>{cp.planReference} — {cp.title}</option>
                    ))}
                  </Select>
                </FormField>
              )}
              {context?.riskAssessments?.length > 0 && (
                <FormField id="fn-ra" label="Linked Risk Assessment">
                  <Select id="fn-ra" value={form.riskAssessmentId} onChange={(e) => setForm({ ...form, riskAssessmentId: e.target.value })}>
                    <option value="">None</option>
                    {context.riskAssessments.map((ra) => (
                      <option key={ra.id} value={ra.id}>{ra.assessmentReference || ra.assessmentRef} — {ra.title}</option>
                    ))}
                  </Select>
                </FormField>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {log === 'FOOD' && (
                <FormField id="fn-diet" label="Dietary Requirements / Texture / Allergies">
                  <Textarea id="fn-diet" rows={2} value={form.dietaryNotes} onChange={(e) => setForm({ ...form, dietaryNotes: e.target.value })} />
                </FormField>
              )}
              <FormField id="fn-notes" label="Additional Notes">
                <Textarea id="fn-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </FormField>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.concernFlag} onChange={(e) => setForm({ ...form, concernFlag: e.target.checked })} className="rounded border-slate-300" />
              <span>Flag nutritional / hydration concern for manager review</span>
            </label>

            <div>
              <Button type="submit" disabled={!selectedSuId || isDemoMode || submitting} className="min-h-[44px]">
                <Plus className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Saving...' : 'Save Entry'}</span>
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
