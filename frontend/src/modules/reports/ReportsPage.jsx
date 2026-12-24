import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  Search,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  FileSpreadsheet,
} from 'lucide-react';
import {
  downloadReportCsv,
  fetchFluidIntakeReport,
  fetchGeneratedReport,
  fetchReportCatalog,
} from '@/services/reportService';
import { fetchStaffList } from '@/services/staffService';
import { fetchServiceUsers } from '@/services/serviceUserService';
import { fetchAuthorisedServiceUsers } from '@/services/careService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { LineChart } from '@/components/charts/LineChart';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

const CATEGORY_ORDER = [
  { id: 'STAFF_HR', label: 'Staff & HR' },
  { id: 'SERVICE_USERS', label: 'Service Users' },
  { id: 'CARE_MANAGEMENT', label: 'Care Management' },
  { id: 'MEDICATION', label: 'Medication (MAR)' },
  { id: 'COMPLIANCE_GOVERNANCE', label: 'Compliance & Governance' },
];

// Fluid intake has its own chart, but is picked from the same report list.
const FLUID_KEY = '__fluid_intake';
const FLUID_REPORT = {
  key: FLUID_KEY,
  category: 'CARE_MANAGEMENT',
  title: 'Fluid Intake',
  description: 'Daily fluid intake in millilitres (ml) by service user.',
  supportedFilters: [],
};

const INITIAL_FILTERS = {
  search: '',
  dateFrom: '',
  dateTo: '',
  status: '',
  category: '',
  staffId: '',
  serviceUserId: '',
  isPrn: '',
};

export function ReportsPage() {
  const { hasPermission } = useAuth();

  const [catalog, setCatalog] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  const [activeCategory, setActiveCategory] = useState('STAFF_HR');
  const [selectedKey, setSelectedKey] = useState('');

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);

  const [staffOptions, setStaffOptions] = useState([]);
  const [serviceUserOptions, setServiceUserOptions] = useState([]);

  const [reportData, setReportData] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportError, setReportError] = useState('');
  const [exporting, setExporting] = useState(false);
  // All matching rows, loaded only for printing so the PDF holds the whole report, not one page.
  const [printRows, setPrintRows] = useState(null);
  const [preparingPrint, setPreparingPrint] = useState(false);

  const canViewFluidIntake =
    hasPermission('daily_care_notes:view') ||
    hasPermission('care_plans:view') ||
    hasPermission('risk_assessments:view') ||
    hasPermission('medication_records:view') ||
    hasPermission('service_users:view');

  const [fluidServiceUsers, setFluidServiceUsers] = useState([]);
  const [fluidSuId, setFluidSuId] = useState('');
  const [fluidRange, setFluidRange] = useState('14');
  const [fluidCustomFrom, setFluidCustomFrom] = useState('');
  const [fluidCustomTo, setFluidCustomTo] = useState('');
  const [fluidData, setFluidData] = useState(null);
  const [fluidLoading, setFluidLoading] = useState(false);
  const [fluidError, setFluidError] = useState('');

  useEffect(() => {
    let active = true;
    async function init() {
      setCatalogLoading(true);
      setCatalogError('');
      try {
        const canViewStaff = hasPermission('staff_records:view');
        const canViewUsers = hasPermission('service_users:view');

        const [reports, staffRes, suRes, authSuList] = await Promise.all([
          fetchReportCatalog(),
          canViewStaff ? fetchStaffList({ page: 1, limit: 50 }) : Promise.resolve(null),
          canViewUsers ? fetchServiceUsers({ page: 1, limit: 50 }) : Promise.resolve(null),
          canViewFluidIntake ? fetchAuthorisedServiceUsers().catch(() => []) : Promise.resolve([]),
        ]);

        if (!active) return;

        setCatalog(reports);
        setStaffOptions(staffRes?.items || []);
        setServiceUserOptions(suRes?.items || []);
        const fluidList = authSuList?.length ? authSuList : suRes?.items || [];
        setFluidServiceUsers(fluidList);
        if (fluidList.length > 0) {
          setFluidSuId((prev) => prev || fluidList[0].id);
        }

        if (reports.length > 0) {
          const firstCat =
            CATEGORY_ORDER.find((c) => reports.some((r) => r.category === c.id))?.id ||
            reports[0].category;
          setActiveCategory(firstCat);
          const firstReport = reports.find((r) => r.category === firstCat) || reports[0];
          setSelectedKey(firstReport.key);
        }
      } catch (err) {
        if (active) setCatalogError(err.message || 'Unable to load reports catalog.');
      } finally {
        if (active) setCatalogLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [hasPermission]);

  useEffect(() => {
    if (!canViewFluidIntake || !fluidSuId) return;
    let active = true;
    async function loadFluid() {
      let from;
      let to;
      if (fluidRange === 'custom') {
        if (!fluidCustomFrom || !fluidCustomTo) return;
        from = fluidCustomFrom;
        to = fluidCustomTo;
      } else {
        const days = Number(fluidRange) || 14;
        const end = new Date();
        const start = new Date(end);
        start.setUTCDate(start.getUTCDate() - (days - 1));
        from = start.toISOString().slice(0, 10);
        to = end.toISOString().slice(0, 10);
      }

      setFluidLoading(true);
      setFluidError('');
      try {
        const res = await fetchFluidIntakeReport({ serviceUserId: fluidSuId, from, to });
        if (active) setFluidData(res);
      } catch (err) {
        if (active) setFluidError(err.message || 'Unable to load fluid intake report.');
      } finally {
        if (active) setFluidLoading(false);
      }
    }
    loadFluid();
    return () => {
      active = false;
    };
  }, [canViewFluidIntake, fluidSuId, fluidRange, fluidCustomFrom, fluidCustomTo]);

  const allReports = useMemo(
    () => (canViewFluidIntake ? [...catalog, FLUID_REPORT] : catalog),
    [catalog, canViewFluidIntake]
  );
  const isFluid = selectedKey === FLUID_KEY;
  const fluidUser = fluidServiceUsers.find((su) => su.id === fluidData?.serviceUserId);
  const fluidPrintName = fluidUser ? `${fluidUser.firstName} ${fluidUser.lastName}` : 'Service user';

  const visibleCategories = useMemo(
    () => CATEGORY_ORDER.filter((cat) => allReports.some((r) => r.category === cat.id)),
    [allReports]
  );

  const categoryReports = useMemo(
    () => allReports.filter((r) => r.category === activeCategory),
    [allReports, activeCategory]
  );

  const selectedDefinition = useMemo(
    () => allReports.find((r) => r.key === selectedKey) || null,
    [allReports, selectedKey]
  );

  useEffect(() => {
    if (!selectedKey) return;
    if (selectedKey === FLUID_KEY) {
      setReportData(null);
      setReportError('');
      return;
    }
    let active = true;
    async function load() {
      setLoadingReport(true);
      setReportError('');
      try {
        const data = await fetchGeneratedReport(selectedKey, {
          ...appliedFilters,
          page,
          limit: 20,
        });
        if (active) setReportData(data);
      } catch (err) {
        if (active) {
          setReportData(null);
          setReportError(err.message || 'Unable to generate report.');
        }
      } finally {
        if (active) setLoadingReport(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedKey, appliedFilters, page]);

  const handleCategorySelect = (catId) => {
    setActiveCategory(catId);
    const first = allReports.find((r) => r.category === catId);
    if (first) {
      setSelectedKey(first.key);
      setFilters(INITIAL_FILTERS);
      setAppliedFilters(INITIAL_FILTERS);
      setPage(1);
    }
  };

  const handleReportSelect = (key) => {
    setSelectedKey(key);
    setFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setPage(1);
  };

  const handleGenerate = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setPage(1);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedFilters((prev) => {
        if (prev.search === filters.search) return prev;
        setPage(1);
        return { ...prev, search: filters.search };
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const handleExportCsv = async () => {
    if (!selectedKey) return;
    setExporting(true);
    setReportError('');
    try {
      await downloadReportCsv(selectedKey, appliedFilters);
    } catch (err) {
      setReportError(err.message || 'Unable to export CSV report.');
    } finally {
      setExporting(false);
    }
  };

  const handlePrintPdf = async () => {
    if (!selectedKey || !reportData) return;
    setPreparingPrint(true);
    setReportError('');
    try {
      const PRINT_PAGE_SIZE = 100;
      const first = await fetchGeneratedReport(selectedKey, { ...appliedFilters, page: 1, limit: PRINT_PAGE_SIZE });
      let rows = first.items || [];
      const totalPages = Math.min(first.pagination?.totalPages || 1, 50);
      for (let p = 2; p <= totalPages; p += 1) {
        const next = await fetchGeneratedReport(selectedKey, { ...appliedFilters, page: p, limit: PRINT_PAGE_SIZE });
        rows = rows.concat(next.items || []);
      }
      setPrintRows(rows);
    } catch (err) {
      setReportError(err.message || 'Unable to prepare the report for printing.');
      setPreparingPrint(false);
    }
  };

  // Print once the full table has rendered, then drop the extra rows.
  useEffect(() => {
    if (!printRows) return undefined;
    const clear = () => {
      setPrintRows(null);
      setPreparingPrint(false);
    };
    window.addEventListener('afterprint', clear, { once: true });
    const frame = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', clear);
    };
  }, [printRows]);

  const appliedFilterSummary = [
    appliedFilters.search && `Search: ${appliedFilters.search}`,
    appliedFilters.dateFrom && `From: ${appliedFilters.dateFrom}`,
    appliedFilters.dateTo && `To: ${appliedFilters.dateTo}`,
    appliedFilters.status && `Status: ${appliedFilters.status}`,
    appliedFilters.category && `Category: ${appliedFilters.category}`,
    appliedFilters.staffId &&
      `Staff: ${(() => {
        const st = staffOptions.find((x) => x.id === appliedFilters.staffId);
        return st ? `${st.firstName} ${st.lastName}` : appliedFilters.staffId;
      })()}`,
    appliedFilters.serviceUserId &&
      `Service user: ${(() => {
        const su = serviceUserOptions.find((x) => x.id === appliedFilters.serviceUserId);
        return su ? `${su.firstName} ${su.lastName}` : appliedFilters.serviceUserId;
      })()}`,
    appliedFilters.isPrn !== '' && `Regimen: ${appliedFilters.isPrn === 'true' ? 'PRN only' : 'Scheduled only'}`,
  ].filter(Boolean);

  const supported = new Set(selectedDefinition?.supportedFilters || []);
  const tableColumns = useMemo(() => {
    if (!reportData?.columns) return [];
    return reportData.columns.map((col) => ({
      key: col.key,
      header: col.label,
      render: (row) => {
        const val = row[col.key];
        if (col.key === 'status' || col.key === 'outcome' || col.key === 'riskLevel' || col.key === 'severity') {
          return <Badge variant="teal">{val}</Badge>;
        }
        return <span className="text-slate-700">{val ?? '--'}</span>;
      },
    }));
  }, [reportData]);

  return (
    <div className="space-y-6">
      <PageHeader
        className="print:hidden"
        title="Reports & Analytics"
        description="Live operational, clinical, HR, medication, and governance reports sourced directly from PostgreSQL."
        badge={<Badge variant="teal">{catalog.length} Available Reports</Badge>}
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={!selectedKey || isFluid || loadingReport || exporting}
            >
              <Download className="h-4 w-4" />
              <span>{exporting ? 'Exporting...' : 'Export CSV (Excel)'}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={isFluid ? () => window.print() : handlePrintPdf}
              disabled={
                isFluid
                  ? !fluidData || fluidLoading || Boolean(fluidError)
                  : !reportData || loadingReport || preparingPrint
              }
            >
              <Printer className="h-4 w-4" />
              <span>{preparingPrint ? 'Preparing...' : 'Print / Save PDF'}</span>
            </Button>
          </div>
        }
      />

      {catalogError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{catalogError}</span>
        </div>
      )}

      {/* Report picker */}
      <Card className="print:hidden">
        <CardContent className="space-y-3 pt-4 sm:pt-6">
          {catalogLoading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
              <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
            </div>
          ) : allReports.length === 0 ? (
            <p className="text-sm text-slate-500">No reports are available for your current role permissions.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField id="rep-category" label="Report Category">
                  <Select
                    id="rep-category"
                    value={activeCategory}
                    onChange={(e) => handleCategorySelect(e.target.value)}
                  >
                    {visibleCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="rep-key" label="Report">
                  <Select id="rep-key" value={selectedKey} onChange={(e) => handleReportSelect(e.target.value)}>
                    {categoryReports.map((rep) => (
                      <option key={rep.key} value={rep.key}>
                        {rep.title}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>
              {selectedDefinition && (
                <p className="flex items-start gap-2 text-sm text-slate-600">
                  <BarChart3 className="h-4 w-4 shrink-0 mt-0.5 text-teal-700" />
                  <span>{selectedDefinition.description}</span>
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {isFluid ? (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Fluid Intake</CardTitle>
                  <CardDescription>Daily fluid intake in millilitres (ml) by service user</CardDescription>
                  {fluidData && (
                    <p className="hidden text-xs text-slate-600 print:block">
                      {fluidPrintName} · {fluidData.from} to {fluidData.to}
                    </p>
                  )}
                </div>
                {fluidData && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="teal">
                      Average: {Number(fluidData.averageMl || 0).toLocaleString()} ml/day
                    </Badge>
                    <Badge variant="neutral">
                      Total: {Number(fluidData.totalMl || 0).toLocaleString()} ml
                    </Badge>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3 print:hidden">
                  <FormField label="Service User" htmlFor="fluid-service-user">
                    <Select
                      id="fluid-service-user"
                      value={fluidSuId}
                      onChange={(e) => setFluidSuId(e.target.value)}
                    >
                      {fluidServiceUsers.length === 0 ? (
                        <option value="">No service users available</option>
                      ) : (
                        fluidServiceUsers.map((su) => (
                          <option key={su.id} value={su.id}>
                            {su.firstName} {su.lastName}
                          </option>
                        ))
                      )}
                    </Select>
                  </FormField>

                  <div className="md:col-span-2 space-y-2">
                    <span className="block text-xs font-medium text-slate-700">Date Range</span>
                    <div className="flex flex-wrap items-center gap-2">
                      {[
                        { value: '7', label: '7 days' },
                        { value: '14', label: '14 days' },
                        { value: '30', label: '30 days' },
                        { value: 'custom', label: 'Custom' },
                      ].map((opt) => (
                        <Button
                          key={opt.value}
                          type="button"
                          size="sm"
                          variant={fluidRange === opt.value ? 'default' : 'outline'}
                          onClick={() => setFluidRange(opt.value)}
                        >
                          {opt.label}
                        </Button>
                      ))}
                    </div>
                    {fluidRange === 'custom' && (
                      <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                        <Input
                          type="date"
                          value={fluidCustomFrom}
                          onChange={(e) => setFluidCustomFrom(e.target.value)}
                          aria-label="Fluid intake from date"
                        />
                        <Input
                          type="date"
                          value={fluidCustomTo}
                          onChange={(e) => setFluidCustomTo(e.target.value)}
                          aria-label="Fluid intake to date"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {fluidError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{fluidError}</span>
                  </div>
                )}

                {fluidLoading ? (
                  <div className="h-56 animate-pulse rounded-lg bg-slate-100" />
                ) : !fluidData || fluidData.totalMl === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-600">
                    No fluid recorded in this period
                  </div>
                ) : (
                  <LineChart data={fluidData.days} ariaLabel="Fluid intake line graph" />
                )}
              </CardContent>
            </Card>
      ) : (
        <>
      {/* Filters & Report Output */}
      {selectedDefinition && (
        <>
          <Card className="print:hidden">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Filters</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerate} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {supported.has('search') && (
                    <FormField id="rep-search" label="Search">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <Input
                          id="rep-search"
                          placeholder="Keyword, ref, or name..."
                          value={filters.search}
                          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                          className="pl-9"
                        />
                      </div>
                    </FormField>
                  )}

                  {supported.has('dateFrom') && (
                    <FormField id="rep-date-from" label="Date From">
                      <Input
                        id="rep-date-from"
                        type="date"
                        value={filters.dateFrom}
                        onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
                      />
                    </FormField>
                  )}

                  {supported.has('dateTo') && (
                    <FormField id="rep-date-to" label="Date To">
                      <Input
                        id="rep-date-to"
                        type="date"
                        value={filters.dateTo}
                        onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
                      />
                    </FormField>
                  )}

                  {supported.has('status') && selectedDefinition.statusOptions?.length > 0 && (
                    <FormField id="rep-status" label="Status">
                      <Select
                        id="rep-status"
                        value={filters.status}
                        onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                      >
                        <option value="">All Statuses</option>
                        {selectedDefinition.statusOptions.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  )}

                  {supported.has('category') && (
                    <FormField id="rep-category" label="Category / Department">
                      <Input
                        id="rep-category"
                        placeholder="e.g. Nursing, Safeguarding..."
                        value={filters.category}
                        onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                      />
                    </FormField>
                  )}

                  {supported.has('staffId') && staffOptions.length > 0 && (
                    <FormField id="rep-staff" label="Staff Member">
                      <Select
                        id="rep-staff"
                        value={filters.staffId}
                        onChange={(e) => setFilters({ ...filters, staffId: e.target.value })}
                      >
                        <option value="">All Staff</option>
                        {staffOptions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.employeeCode} — {s.firstName} {s.lastName}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  )}

                  {supported.has('serviceUserId') && serviceUserOptions.length > 0 && (
                    <FormField id="rep-su" label="Service User">
                      <Select
                        id="rep-su"
                        value={filters.serviceUserId}
                        onChange={(e) => setFilters({ ...filters, serviceUserId: e.target.value })}
                      >
                        <option value="">All Service Users</option>
                        {serviceUserOptions.map((su) => (
                          <option key={su.id} value={su.id}>
                            {su.referenceCode} — {su.firstName} {su.lastName}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  )}

                  {supported.has('isPrn') && (
                    <FormField id="rep-prn" label="Medication Regimen">
                      <Select
                        id="rep-prn"
                        value={filters.isPrn}
                        onChange={(e) => setFilters({ ...filters, isPrn: e.target.value })}
                      >
                        <option value="">All (Scheduled & PRN)</option>
                        <option value="false">Scheduled Only</option>
                        <option value="true">PRN Only</option>
                      </Select>
                    </FormField>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={loadingReport}>
                      <RefreshCw className={`h-4 w-4 ${loadingReport ? 'animate-spin' : ''}`} />
                      <span>{loadingReport ? 'Generating...' : 'Generate Report'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleClearFilters}
                      disabled={loadingReport}
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Clear Filters</span>
                    </Button>
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>CSV exports open directly in Microsoft Excel and include formula-injection protection.</span>
                  </p>
                </div>
              </form>
            </CardContent>
          </Card>

          {reportError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{reportError}</span>
            </div>
          )}

          {/* Summary KPI Cards */}
          {reportData?.summaryCards?.length > 0 && (
            <div
              className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${
                reportData.summaryCards.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
              }`}
            >
              {reportData.summaryCards.map((card, idx) => (
                <Card
                  key={card.label}
                  className={`border-l-4 ${
                    idx === 0 ? 'border-l-navy-900' : 'border-l-teal-600'
                  }`}
                >
                  <CardContent className="px-5 py-5 sm:pt-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {card.label}
                    </p>
                    <p className="mt-1.5 text-2xl font-bold text-navy-900">{card.value}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Result Table & Pagination */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{selectedDefinition.title}</CardTitle>
                  <CardDescription>
                    {reportData?.report?.generatedAt
                      ? `Generated at ${reportData.report.generatedAt.slice(0, 19).replace('T', ' ')} UTC`
                      : 'Live report results'}
                  </CardDescription>
                  <p className="hidden text-xs text-slate-600 print:block">
                    {appliedFilterSummary.length ? `Filters: ${appliedFilterSummary.join(' · ')}` : 'Filters: none (all records)'}
                  </p>
                </div>
                {reportData?.pagination && (
                  <Badge variant="neutral">{reportData.pagination.total} Matching Records</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingReport ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-10 animate-pulse rounded bg-slate-100" />
                  ))}
                </div>
              ) : !reportData || reportData.items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-600">
                  No records match the selected report filters.
                </div>
              ) : (
                <>
                  <ResponsiveTable
                    className={printRows ? 'print:hidden' : undefined}
                    columns={tableColumns}
                    data={reportData.items}
                    emptyMessage="No report records found."
                  />
                  {printRows && (
                    <table className="hidden w-full border-collapse text-left text-[10px] print:table">
                      <thead>
                        <tr>
                          {tableColumns.map((col) => (
                            <th key={col.key} className="border border-slate-300 bg-slate-100 px-2 py-1 font-semibold">
                              {col.header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {printRows.map((row, idx) => (
                          <tr key={row.id || idx}>
                            {tableColumns.map((col) => (
                              <td key={col.key} className="border border-slate-300 px-2 py-1 align-top">
                                {row[col.key] ?? '--'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 print:hidden">
                    <p className="text-xs text-slate-500">
                      Page {reportData.pagination.page} of {reportData.pagination.totalPages} (
                      {reportData.pagination.total} total)
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={reportData.pagination.page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span>Previous</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={reportData.pagination.page >= reportData.pagination.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        <span>Next</span>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
        </>
      )}


    </div>
  );
}

