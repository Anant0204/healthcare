import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  HeartHandshake,
  Bell,
  CalendarClock,
  FileText,
  MessageSquare,
  Sparkles,
  ThumbsUp,
  HelpCircle,
  User,
  LogOut,
  AlertCircle,
  CheckCircle2,
  Send,
  LayoutDashboard,
  FolderOpen,
  ClipboardList,
  ShieldCheck,
  ArrowRight,
  Clock,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import {
  createFamilyConcern,
  createFamilyConversation,
  createFamilyFeedback,
  fetchFamilyActivities,
  fetchFamilyAppointments,
  fetchFamilyCarePlans,
  fetchFamilyCareUpdates,
  fetchFamilyConcerns,
  fetchFamilyConversations,
  fetchFamilyDashboard,
  fetchFamilyDocuments,
  fetchFamilyFeedback,
  fetchFamilyMessages,
  fetchFamilyNotifications,
  familyLogout,
  familyRefresh,
  markFamilyNotificationRead,
  sendFamilyMessage,
  updateFamilyProfile,
} from '@/services/familyPortalService';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
<<<<<<< HEAD
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { BeaumontLogo } from '@/components/common/BeaumontLogo';
=======
import { FamilyOverviewTab } from './FamilyOverviewTab';
import { FamilySharedRecordsTab } from './FamilySharedRecordsTab';
import { FamilyMessagesTab } from './FamilyMessagesTab';
import { FamilyContactTab, FamilyFeedbackTab, FamilyNotificationsTab } from './FamilyEngagementTabs';
>>>>>>> 225c66c (add)

const NAV_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'updates', label: 'Care Updates', icon: Sparkles, perm: 'CARE_UPDATES' },
  { id: 'appointments', label: 'Appointments', icon: CalendarClock, perm: 'APPOINTMENTS' },
  { id: 'care-plans', label: 'Care Plans', icon: ClipboardList, perm: 'CARE_PLANS' },
  { id: 'activities', label: 'Activities', icon: HeartHandshake, perm: 'ACTIVITIES' },
  { id: 'messages', label: 'Messages', icon: MessageSquare, perm: 'MESSAGES' },
  // TODO: Re-enable Documents tab once real file upload/storage (S3/R2) is integrated.
  { id: 'feedback', label: 'Feedback', icon: ThumbsUp, perm: 'FEEDBACK' },
  { id: 'concerns', label: 'Concerns', icon: HelpCircle, perm: 'CONCERNS' },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'contact', label: 'Contact Details', icon: User },
];

const DASHBOARD_SECTION_CARDS = [
  {
    id: 'updates',
    title: 'Care Updates',
    description: 'Approved wellbeing & progress updates',
    icon: Sparkles,
    perm: 'CARE_UPDATES',
    circleClass: 'bg-emerald-500 text-white',
    ringClass: 'group-hover:ring-emerald-100',
  },
  {
    id: 'appointments',
    title: 'Appointments',
    description: 'Health visits & important dates',
    icon: CalendarClock,
    perm: 'APPOINTMENTS',
    circleClass: 'bg-indigo-500 text-white',
    ringClass: 'group-hover:ring-indigo-100',
  },
  {
    id: 'care-plans',
    title: 'Care Plans',
    description: 'Approved care plan summaries',
    icon: ClipboardList,
    perm: 'CARE_PLANS',
    circleClass: 'bg-blue-600 text-white',
    ringClass: 'group-hover:ring-blue-100',
  },
  {
    id: 'activities',
    title: 'Activities & Social Engagement',
    description: 'Social events & daily engagement',
    icon: HeartHandshake,
    perm: 'ACTIVITIES',
    circleClass: 'bg-amber-500 text-white',
    ringClass: 'group-hover:ring-amber-100',
  },
  {
    id: 'messages',
    title: 'Communication',
    description: 'Secure messaging with care team',
    icon: MessageSquare,
    perm: 'MESSAGES',
    circleClass: 'bg-cyan-600 text-white',
    ringClass: 'group-hover:ring-cyan-100',
  },
<<<<<<< HEAD
  {
    id: 'documents',
    title: 'Documents',
    description: 'Approved files & information',
    icon: FolderOpen,
    perm: 'DOCUMENTS',
    circleClass: 'bg-orange-500 text-white',
    ringClass: 'group-hover:ring-orange-100',
  },
=======
  // TODO: Re-enable Documents card once real file upload/storage (S3/R2) is integrated.
>>>>>>> 225c66c (add)
  {
    id: 'feedback',
    title: 'Feedback',
    description: 'Share compliments & suggestions',
    icon: ThumbsUp,
    perm: 'FEEDBACK',
    circleClass: 'bg-purple-600 text-white',
    ringClass: 'group-hover:ring-purple-100',
  },
  {
    id: 'concerns',
    title: 'Concerns',
    description: 'Raise questions or concerns',
    icon: HelpCircle,
    perm: 'CONCERNS',
    circleClass: 'bg-rose-500 text-white',
    ringClass: 'group-hover:ring-rose-100',
  },
  {
    id: 'notifications',
    title: 'Notifications',
    description: 'Portal updates & reminders',
    icon: Bell,
    circleClass: 'bg-sky-500 text-white',
    ringClass: 'group-hover:ring-sky-100',
  },
  {
    id: 'contact',
    title: 'Contact Details',
    description: 'Your phone, address & preferences',
    icon: User,
    circleClass: 'bg-slate-700 text-white',
    ringClass: 'group-hover:ring-slate-200',
  },
];

function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getInitials(firstName = '', lastName = '') {
  return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase() || 'SU';
}

export function FamilyPortalPage() {
  const navigate = useNavigate();
  const { section } = useParams();
  const activeTab = NAV_ITEMS.some((t) => t.id === section && t.id !== 'overview') ? section : 'overview';

  const [loading, setLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const [dashboard, setDashboard] = useState(null);
  const [selectedSuId, setSelectedSuId] = useState('');
  const [tabData, setTabData] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [profileForm, setProfileForm] = useState({
    phone: '',
    addressLine1: '',
    city: '',
    postcode: '',
    preferredContactMethod: 'EMAIL',
  });
  const [msgForm, setMsgForm] = useState({ subject: '', body: '' });
  const [activeConvId, setActiveConvId] = useState('');
  const [messages, setMessages] = useState([]);
  const [fbForm, setFbForm] = useState({ type: 'COMPLIMENT', subject: '', description: '' });

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      let data;
      try {
        data = await fetchFamilyDashboard();
      } catch (err) {
        if (err.status === 401) {
          await familyRefresh();
          data = await fetchFamilyDashboard();
        } else {
          throw err;
        }
      }
      setDashboard(data);
      const links = data?.authorisedServiceUsers || [];
      if (links.length > 0 && !selectedSuId) {
        setSelectedSuId(links[0].serviceUser.id);
      }
      const acc = data?.familyAccount;
      if (acc) {
        setProfileForm({
          phone: acc.phone || '',
          addressLine1: acc.addressLine1 || '',
          city: acc.city || '',
          postcode: acc.postcode || '',
          preferredContactMethod: acc.preferredContactMethod || 'EMAIL',
        });
      }
      const notifRes = await fetchFamilyNotifications().catch(() => ({ data: { items: [] } }));
      setNotifications(notifRes.data?.items || []);
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        navigate('/login', { replace: true });
      } else {
        setError(err?.message || 'Unable to load Family Portal dashboard.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const links = dashboard?.authorisedServiceUsers || [];
  const currentLink = links.find((l) => l.serviceUser.id === selectedSuId) || links[0] || null;
  const activeSummary = currentLink ? dashboard?.summaryByServiceUser?.[currentLink.serviceUser.id] || {} : {};

  const hasModulePerm = (permKey) => {
    if (!permKey) return true;
    const p = currentLink?.modulePermissions?.find((m) => m.module === permKey);
    return Boolean(p?.canView);
  };

  const loadTabData = async (tab = activeTab, suId = selectedSuId) => {
    setError('');
    if (tab === 'overview' || tab === 'contact') {
      setTabLoading(false);
      return;
    }
    if (tab === 'notifications') {
      setTabLoading(true);
      try {
        const res = await fetchFamilyNotifications();
        setNotifications(res.data?.items || []);
      } catch (err) {
        setError(err.message || 'Could not load notifications.');
      } finally {
        setTabLoading(false);
      }
      return;
    }
    if (!suId) {
      setTabData([]);
      return;
    }

    setTabLoading(true);
    try {
      let res;
      if (tab === 'updates') res = await fetchFamilyCareUpdates(suId);
      else if (tab === 'care-plans') res = await fetchFamilyCarePlans(suId);
      else if (tab === 'appointments') res = await fetchFamilyAppointments(suId);
      else if (tab === 'activities') res = await fetchFamilyActivities(suId);
      else if (tab === 'documents') res = await fetchFamilyDocuments(suId);
      else if (tab === 'messages') res = await fetchFamilyConversations(suId);
      else if (tab === 'feedback') res = await fetchFamilyFeedback(suId);
      else if (tab === 'concerns') res = await fetchFamilyConcerns(suId);
      setTabData(res?.data?.items || []);
    } catch (err) {
      setTabData([]);
      setError(err.message || 'Access is not currently enabled for this section.');
    } finally {
      setTabLoading(false);
    }
  };

  useEffect(() => {
    loadTabData(activeTab, selectedSuId);
  }, [activeTab, selectedSuId]);

  const handleSelectSection = (tabId) => {
    setActiveConvId('');
    setSuccess('');
    setError('');
    if (tabId === 'concerns') {
      setFbForm({ type: 'CONCERN', subject: '', description: '' });
    } else if (tabId === 'feedback') {
      setFbForm({ type: 'COMPLIMENT', subject: '', description: '' });
    }
    navigate(tabId === 'overview' ? '/family' : `/family/${tabId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await updateFamilyProfile(profileForm);
      setSuccess('Your contact details have been updated.');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!selectedSuId || !msgForm.body.trim()) return;
    setError('');
    try {
      if (activeConvId) {
        await sendFamilyMessage(selectedSuId, activeConvId, { body: msgForm.body });
        const res = await fetchFamilyMessages(selectedSuId, activeConvId);
        setMessages(res.data?.items || []);
      } else {
        const res = await createFamilyConversation(selectedSuId, {
          subject: msgForm.subject || 'Family Message',
          body: msgForm.body,
        });
        setActiveConvId(res.data?.conversation?.id || '');
        await loadTabData('messages', selectedSuId);
      }
      setMsgForm({ subject: '', body: '' });
      setSuccess('Message sent to the care team.');
    } catch (err) {
      setError(err.message || 'Could not send message.');
    }
  };

  const handleSubmitFeedback = async (e, isConcern) => {
    e.preventDefault();
    if (!selectedSuId) return;
    setError('');
    try {
      const payload = {
        type: isConcern
          ? fbForm.type === 'QUESTION'
            ? 'QUESTION'
            : 'CONCERN'
          : fbForm.type === 'SUGGESTION'
            ? 'SUGGESTION'
            : 'COMPLIMENT',
        subject: fbForm.subject,
        description: fbForm.description,
      };
      if (isConcern) await createFamilyConcern(selectedSuId, payload);
      else await createFamilyFeedback(selectedSuId, payload);
      setFbForm({ type: isConcern ? 'CONCERN' : 'COMPLIMENT', subject: '', description: '' });
      setSuccess(isConcern ? 'Your concern has been submitted.' : 'Thank you for your feedback.');
      await loadTabData(activeTab, selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not submit entry.');
    }
  };

  const handleLogout = async () => {
    await familyLogout();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm text-slate-600">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
        Loading Beaumont Connect Family Portal...
      </div>
    );
  }

  const acc = dashboard?.familyAccount;
  const unreadCount = dashboard?.unreadNotifications || 0;
  const currentTabMeta = NAV_ITEMS.find((t) => t.id === activeTab);

  return (
    <div className="min-h-screen bg-slate-50/70">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => handleSelectSection('overview')}
            className="flex items-center gap-3 text-left focus:outline-none"
          >
            <BeaumontLogo size={40} variant="light" className="shrink-0" />
            <div>
              <h1 className="text-base font-bold text-navy-900 sm:text-lg">
                Beaumont Connect Family Portal
              </h1>
              <p className="text-xs text-slate-600">
                Welcome back, <span className="font-medium text-navy-900">{acc?.firstName} {acc?.lastName}</span>
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            {links.length > 0 && (
              <Select
                aria-label="Select authorised relative"
                value={selectedSuId}
                onChange={(e) => {
                  setSelectedSuId(e.target.value);
                  setActiveConvId('');
                }}
                className="w-44 sm:w-56 text-sm"
              >
                {links.map((l) => (
                  <option key={l.serviceUser.id} value={l.serviceUser.id}>
                    {l.serviceUser.firstName} {l.serviceUser.lastName}
                  </option>
                ))}
              </Select>
            )}

            <button
              type="button"
              onClick={() => handleSelectSection('notifications')}
              aria-label="Notifications"
              title="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-teal-50 hover:text-teal-700 transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectSection('contact')}
              aria-label="Contact Details & Profile"
              title="Contact Details"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-teal-50 hover:text-teal-700 transition-colors"
            >
              <User className="h-4 w-4" />
            </button>

            <Button variant="outline" size="sm" onClick={handleLogout} className="gap-1.5">
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Main Content Area (Full Width) */}
        <main className="min-w-0 space-y-6">
          {activeTab !== 'overview' && (
            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSelectSection('overview')}
                className="gap-1.5"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Dashboard</span>
              </Button>
              <span className="text-xs font-medium text-slate-500">
                {currentTabMeta?.label}
              </span>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-sm text-teal-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

<<<<<<< HEAD
          {/* OVERVIEW / MAIN DASHBOARD */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Authorised Relative Card */}
              {links.length === 0 ? (
                <Card className="border-slate-200 bg-white shadow-xs">
                  <CardHeader>
                    <CardTitle className="text-navy-900">No Active Authorised Relative</CardTitle>
                    <CardDescription>
                      Your family account is signed in, but no active consented relative link is currently enabled.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-slate-600">
                    Please contact the care team if you believe you should have access to updates for your relative.
                  </CardContent>
                </Card>
              ) : (
                <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
                  <div className="bg-gradient-to-r from-navy-900 to-teal-800 px-6 py-4 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-4">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white/30 bg-white/15 text-lg font-bold text-white">
                          {getInitials(currentLink.serviceUser.firstName, currentLink.serviceUser.lastName)}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-bold">
                              {currentLink.serviceUser.firstName} {currentLink.serviceUser.lastName}
                            </h2>
                            {currentLink.serviceUser.preferredName && (
                              <span className="text-xs text-teal-100">
                                ({currentLink.serviceUser.preferredName})
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-teal-100 mt-0.5">
                            Relationship: {currentLink.relationshipType.replace(/_/g, ' ')}
                            {currentLink.isPrimaryNextOfKin ? ' • Primary Next of Kin' : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-medium text-emerald-100 border border-emerald-300/30">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Active &amp; Consented
                        </span>
                      </div>
                    </div>
                  </div>

                  <CardContent className="p-5 sm:p-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Last Approved Care Update
                        </p>
                        {!hasModulePerm('CARE_UPDATES') ? (
                          <p className="text-sm text-slate-500">
                            Care Updates sharing is not currently enabled for this link.
                          </p>
                        ) : activeSummary.latestCareUpdate ? (
                          <div>
                            <p className="font-semibold text-navy-900">
                              {activeSummary.latestCareUpdate.title}
                            </p>
                            <p className="text-sm text-slate-600 line-clamp-2 mt-0.5">
                              {activeSummary.latestCareUpdate.summaryText}
                            </p>
                            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Published {formatDate(activeSummary.latestCareUpdate.publishedAt)}
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm text-slate-500">No approved updates have been published yet.</p>
                        )}
                      </div>

                      {hasModulePerm('CARE_UPDATES') && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleSelectSection('updates')}
                          className="shrink-0"
                        >
                          View Updates
                          <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Dashboard Summary Cards (Real Permission-Gated Data Only) */}
              {links.length > 0 && (
                <section aria-label="Dashboard Summary">
                  <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
                    At a Glance
                  </h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <Card className="border-slate-200 bg-white shadow-xs">
                      <CardContent className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-500">Latest Care Update</p>
                          <p className="mt-1 font-semibold text-navy-900 truncate">
                            {!hasModulePerm('CARE_UPDATES')
                              ? 'Not enabled'
                              : activeSummary.latestCareUpdate?.title || 'None published yet'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {activeSummary.latestCareUpdate?.publishedAt
                              ? formatDate(activeSummary.latestCareUpdate.publishedAt)
                              : 'Approved wellbeing updates'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700">
                          <Sparkles className="h-5 w-5" />
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-slate-200 bg-white shadow-xs">
                      <CardContent className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-500">Upcoming Appointments</p>
                          <p className="mt-1 text-2xl font-bold text-navy-900">
                            {hasModulePerm('APPOINTMENTS') ? activeSummary.upcomingAppointmentsCount ?? 0 : '—'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 truncate">
                            {!hasModulePerm('APPOINTMENTS')
                              ? 'Not enabled'
                              : activeSummary.nextAppointment
                                ? `Next: ${formatDate(activeSummary.nextAppointment.startsAt)}`
                                : 'No upcoming dates shared'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-sky-50 p-2.5 text-sky-700">
                          <CalendarClock className="h-5 w-5" />
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-slate-200 bg-white shadow-xs">
                      <CardContent className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-500">Recent Activities</p>
                          <p className="mt-1 text-2xl font-bold text-navy-900">
                            {hasModulePerm('ACTIVITIES') ? activeSummary.recentActivitiesCount ?? 0 : '—'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 truncate">
                            {!hasModulePerm('ACTIVITIES')
                              ? 'Not enabled'
                              : activeSummary.latestActivity?.title || 'Social & engagement updates'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                          <HeartHandshake className="h-5 w-5" />
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-slate-200 bg-white shadow-xs">
                      <CardContent className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-500">Active Conversations</p>
                          <p className="mt-1 text-2xl font-bold text-navy-900">
                            {hasModulePerm('MESSAGES') ? activeSummary.conversationsCount ?? 0 : '—'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {hasModulePerm('MESSAGES')
                              ? `${unreadCount} unread portal notification${unreadCount === 1 ? '' : 's'}`
                              : 'Not enabled'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-cyan-50 p-2.5 text-cyan-700">
                          <MessageSquare className="h-5 w-5" />
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-slate-200 bg-white shadow-xs">
                      <CardContent className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-500">Shared Documents</p>
                          <p className="mt-1 text-2xl font-bold text-navy-900">
                            {hasModulePerm('DOCUMENTS') ? activeSummary.sharedDocumentsCount ?? 0 : '—'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {hasModulePerm('DOCUMENTS') ? 'Approved files available' : 'Not enabled'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
                          <FolderOpen className="h-5 w-5" />
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-slate-200 bg-white shadow-xs">
                      <CardContent className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-500">Pending Responses</p>
                          <p className="mt-1 text-2xl font-bold text-navy-900">
                            {hasModulePerm('FEEDBACK') || hasModulePerm('CONCERNS')
                              ? activeSummary.pendingResponsesCount ?? 0
                              : '—'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {hasModulePerm('FEEDBACK') || hasModulePerm('CONCERNS')
                              ? 'Open feedback & concerns'
                              : 'Not enabled'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-rose-50 p-2.5 text-rose-700">
                          <HelpCircle className="h-5 w-5" />
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </section>
              )}

              {/* 10 Main Dashboard Section Tiles */}
              <section aria-label="Family Portal Sections">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                    Your Portal Sections
                  </h2>
                  <span className="text-xs text-slate-400">
                    Only consented &amp; authorised sections can be opened
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {DASHBOARD_SECTION_CARDS.map((card) => {
                    const Icon = card.icon;
                    const allowed = !card.perm || (links.length > 0 && hasModulePerm(card.perm));
                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={!allowed}
                        onClick={() => handleSelectSection(card.id)}
                        className={`relative group flex flex-col items-center justify-center gap-3 rounded-2xl border p-5 text-center transition-all ${allowed
                          ? 'border-slate-200 bg-white shadow-xs hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600'
                          : 'border-slate-200/80 bg-slate-100/70 opacity-60 cursor-not-allowed'
                          }`}
                      >
                        {card.id === 'notifications' && unreadCount > 0 && (
                          <span className="absolute right-3 top-3 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                            {unreadCount}
                          </span>
                        )}
                        <div
                          className={`flex h-14 w-14 items-center justify-center rounded-full shadow-sm ring-4 ring-transparent transition-all ${card.circleClass} ${card.ringClass}`}
                        >
                          <Icon className="h-7 w-7" aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-xs sm:text-sm font-semibold text-navy-900 leading-snug">
                            {card.title}
                          </h3>
                          <p className="text-[11px] text-slate-500 leading-snug">
                            {allowed ? card.description : 'Requires care team consent'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* SHARED CONTENT SECTIONS */}
          {(activeTab === 'updates' ||
            activeTab === 'care-plans' ||
            activeTab === 'appointments' ||
            activeTab === 'activities' ||
            activeTab === 'documents') && (
              <Card className="border-slate-200 bg-white shadow-xs">
                <CardHeader>
                  <CardTitle className="text-navy-900">{currentTabMeta?.label}</CardTitle>
                  <CardDescription>
                    Information shared by the care team for{' '}
                    {currentLink ? `${currentLink.serviceUser.firstName} ${currentLink.serviceUser.lastName}` : 'your relative'}.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {tabLoading ? (
                    <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                      Loading {currentTabMeta?.label?.toLowerCase()}...
                    </div>
                  ) : tabData.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                      No shared items available in this section yet.
                    </div>
                  ) : (
                    tabData.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5 shadow-2xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-navy-900">
                            {item.title || item.originalFilename}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.wellbeingMood && (
                              <Badge variant="neutral">Mood: {item.wellbeingMood}</Badge>
                            )}
                            {item.engagementLevel && (
                              <Badge variant="neutral">Engagement: {item.engagementLevel}</Badge>
                            )}
                            <Badge variant="teal">
                              {item.category || item.appointmentType || item.status || 'Shared'}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-sm text-slate-700 whitespace-pre-line">
                          {item.summaryText ||
                            item.approvedSummary ||
                            item.description ||
                            item.familyVisibleNote ||
                            item.originalFilename}
                        </p>
                        {item.goalsSummary && (
                          <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2">
                            <span className="font-medium">Goals:</span> {item.goalsSummary}
                          </p>
                        )}
                        {(item.startsAt || item.occurredAt || item.publishedAt) && (
                          <p className="text-xs text-slate-400 pt-1">
                            {item.startsAt
                              ? `${new Date(item.startsAt) >= new Date() ? 'Upcoming' : 'Previous'}: ${formatDateTime(item.startsAt)}`
                              : item.occurredAt
                                ? `Date: ${formatDateTime(item.occurredAt)}`
                                : `Published: ${formatDate(item.publishedAt)}`}
                            {item.location ? ` • ${item.location}` : ''}
                            {item.clinicianOrOrg ? ` • ${item.clinicianOrOrg}` : ''}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            )}

          {/* COMMUNICATION / MESSAGES */}
          {activeTab === 'messages' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card className="border-slate-200 bg-white shadow-xs">
                <CardHeader>
                  <CardTitle className="text-navy-900">Conversations with Care Team</CardTitle>
                  <CardDescription>Select a thread or start a new message.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {tabLoading ? (
                    <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                      Loading conversations...
                    </div>
                  ) : tabData.length === 0 ? (
                    <p className="text-sm text-slate-500">No conversations started yet.</p>
                  ) : (
                    tabData.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={async () => {
                          setActiveConvId(c.id);
                          const res = await fetchFamilyMessages(selectedSuId, c.id);
                          setMessages(res.data?.items || []);
                        }}
                        className={`w-full rounded-xl border p-3 text-left transition-colors ${activeConvId === c.id
                          ? 'border-teal-500 bg-teal-50/60'
                          : 'border-slate-200 hover:bg-slate-50'
                          }`}
                      >
                        <p className="font-semibold text-sm text-navy-900">{c.subject}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {c.messages?.[0]?.body || 'Open thread'}
                        </p>
                      </button>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="border-slate-200 bg-white shadow-xs">
                <CardHeader>
                  <CardTitle className="text-navy-900">
                    {activeConvId ? 'Conversation Thread' : 'Start New Message'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {activeConvId && (
                    <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3 bg-slate-50">
                      {messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-xl p-2.5 text-xs ${m.senderType === 'FAMILY'
                            ? 'bg-teal-600 text-white ml-6'
                            : 'bg-white border border-slate-200 text-slate-800 mr-6'
                            }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-2 opacity-80 text-[10px]">
                            <span className="font-semibold">
                              {m.senderType === 'FAMILY' ? 'You' : 'Care Team'}
                            </span>
                            {m.createdAt && <span>{formatDateTime(m.createdAt)}</span>}
                          </div>
                          <p>{m.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <form onSubmit={handleSendMessage} className="space-y-3">
                    {!activeConvId && (
                      <FormField id="fm-subj" label="Subject" required>
                        <Input
                          id="fm-subj"
                          value={msgForm.subject}
                          onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })}
                          required
                        />
                      </FormField>
                    )}
                    <FormField id="fm-body" label="Message" required>
                      <Textarea
                        id="fm-body"
                        rows={3}
                        value={msgForm.body}
                        onChange={(e) => setMsgForm({ ...msgForm, body: e.target.value })}
                        required
                      />
                    </FormField>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit">
                        <Send className="h-4 w-4 mr-1.5" />
                        <span>Send Message</span>
                      </Button>
                      {activeConvId && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setActiveConvId('');
                            setMessages([]);
                          }}
                        >
                          New Topic
                        </Button>
                      )}
                    </div>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}

          {/* FEEDBACK & CONCERNS */}
          {(activeTab === 'feedback' || activeTab === 'concerns') && (
            <Card className="border-slate-200 bg-white shadow-xs">
              <CardHeader>
                <CardTitle className="text-navy-900">
                  {activeTab === 'concerns' ? 'Raise a Question or Concern' : 'Submit Feedback'}
                </CardTitle>
                <CardDescription>
                  {activeTab === 'concerns'
                    ? 'Your concerns are logged securely for management review and follow-up.'
                    : 'Share compliments or suggestions with the Beaumont Ridge team.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <form
                  onSubmit={(e) => handleSubmitFeedback(e, activeTab === 'concerns')}
                  className="space-y-4"
                >
                  <FormField id="fb-type" label="Type">
                    <Select
                      id="fb-type"
                      value={fbForm.type}
                      onChange={(e) => setFbForm({ ...fbForm, type: e.target.value })}
                    >
                      {activeTab === 'concerns' ? (
                        <>
                          <option value="CONCERN">Concern</option>
                          <option value="QUESTION">Question</option>
                        </>
                      ) : (
                        <>
                          <option value="COMPLIMENT">Compliment</option>
                          <option value="SUGGESTION">Suggestion</option>
                        </>
                      )}
                    </Select>
                  </FormField>
                  <FormField id="fb-subj" label="Subject" required>
                    <Input
                      id="fb-subj"
                      value={fbForm.subject}
                      onChange={(e) => setFbForm({ ...fbForm, subject: e.target.value })}
                      required
                    />
                  </FormField>
                  <FormField id="fb-desc" label="Details" required>
                    <Textarea
                      id="fb-desc"
                      rows={3}
                      value={fbForm.description}
                      onChange={(e) => setFbForm({ ...fbForm, description: e.target.value })}
                      required
                    />
                  </FormField>
                  <Button type="submit">Submit</Button>
                </form>

                <div className="space-y-2">
                  {tabLoading ? (
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                      Loading submissions...
                    </div>
                  ) : tabData.length === 0 ? (
                    <p className="text-sm text-slate-500">No submissions recorded yet.</p>
                  ) : (
                    tabData.map((f) => (
                      <div key={f.id} className="rounded-xl border border-slate-200 p-3.5 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-navy-900">{f.subject}</span>
                          <Badge variant="neutral">{f.status}</Badge>
                        </div>
                        <p className="mt-1 text-slate-600">{f.description}</p>
                        {f.staffResponse && (
                          <p className="mt-2 rounded-lg bg-teal-50 p-2 text-xs text-teal-800 font-medium">
                            Staff Response: {f.staffResponse}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <Card className="border-slate-200 bg-white shadow-xs">
              <CardHeader>
                <CardTitle className="text-navy-900">Notifications</CardTitle>
                <CardDescription>Updates and alerts for your authorised family links.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {tabLoading ? (
                  <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                    Loading notifications...
                  </div>
                ) : notifications.length === 0 ? (
                  <p className="text-sm text-slate-500">No notifications.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${n.readAt ? 'border-slate-200 bg-white' : 'border-teal-200 bg-teal-50/40'
                        }`}
                    >
                      <div>
                        <p className="font-semibold text-sm text-navy-900">{n.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                      </div>
                      {!n.readAt && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await markFamilyNotificationRead(n.id);
                            await loadTabData('notifications');
                            await loadDashboard();
                          }}
                        >
                          Mark Read
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {/* CONTACT DETAILS */}
          {activeTab === 'contact' && (
            <Card className="border-slate-200 bg-white shadow-xs">
              <CardHeader>
                <CardTitle className="text-navy-900">Your Contact Details &amp; Preferences</CardTitle>
                <CardDescription>Keep your phone number, address, and contact preferences up to date.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField id="fp-phone" label="Phone">
                    <Input
                      id="fp-phone"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    />
                  </FormField>
                  <FormField id="fp-pref" label="Preferred Contact">
                    <Select
                      id="fp-pref"
                      value={profileForm.preferredContactMethod}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, preferredContactMethod: e.target.value })
                      }
                    >
                      <option value="EMAIL">Email</option>
                      <option value="PHONE">Phone</option>
                      <option value="PORTAL">Portal</option>
                    </Select>
                  </FormField>
                  <FormField id="fp-addr" label="Address">
                    <Input
                      id="fp-addr"
                      value={profileForm.addressLine1}
                      onChange={(e) => setProfileForm({ ...profileForm, addressLine1: e.target.value })}
                    />
                  </FormField>
                  <FormField id="fp-city" label="City">
                    <Input
                      id="fp-city"
                      value={profileForm.city}
                      onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                    />
                  </FormField>
                  <FormField id="fp-post" label="Postcode">
                    <Input
                      id="fp-post"
                      value={profileForm.postcode}
                      onChange={(e) => setProfileForm({ ...profileForm, postcode: e.target.value })}
                    />
                  </FormField>
                  <div className="sm:col-span-2">
                    <Button type="submit">Save Contact Details</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </main>
=======
          {/* Main Content Area */}
          <main className="min-w-0 flex-1 space-y-6">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-sm text-teal-800"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{success}</span>
              </div>
            )}

            {activeTab === 'overview' && (
              <FamilyOverviewTab
                links={links}
                currentLink={currentLink}
                activeSummary={activeSummary}
                unreadCount={unreadCount}
                hasModulePerm={hasModulePerm}
                sectionCards={DASHBOARD_SECTION_CARDS}
                onSelectSection={handleSelectSection}
                getInitials={getInitials}
                formatDate={formatDate}
              />
            )}

            {(activeTab === 'updates' ||
              activeTab === 'care-plans' ||
              activeTab === 'appointments' ||
              activeTab === 'activities') && (
              <FamilySharedRecordsTab
                title={currentTabMeta?.label}
                currentLink={currentLink}
                tabLoading={tabLoading}
                tabData={tabData}
                formatDate={formatDate}
                formatDateTime={formatDateTime}
              />
            )}

            {activeTab === 'messages' && (
              <FamilyMessagesTab
                tabLoading={tabLoading}
                conversations={tabData}
                activeConvId={activeConvId}
                messages={messages}
                msgForm={msgForm}
                setMsgForm={setMsgForm}
                onSelectConversation={async (convId) => {
                  setActiveConvId(convId);
                  const res = await fetchFamilyMessages(selectedSuId, convId);
                  setMessages(res.data?.items || []);
                }}
                onResetConversation={() => {
                  setActiveConvId('');
                  setMessages([]);
                }}
                onSendMessage={handleSendMessage}
              />
            )}

            {(activeTab === 'feedback' || activeTab === 'concerns') && (
              <FamilyFeedbackTab
                isConcerns={activeTab === 'concerns'}
                fbForm={fbForm}
                setFbForm={setFbForm}
                tabLoading={tabLoading}
                items={tabData}
                onSubmit={handleSubmitFeedback}
              />
            )}

            {activeTab === 'notifications' && (
              <FamilyNotificationsTab
                tabLoading={tabLoading}
                notifications={notifications}
                onMarkRead={async (notifId) => {
                  await markFamilyNotificationRead(notifId);
                  await loadTabData('notifications');
                  await loadDashboard();
                }}
              />
            )}

            {activeTab === 'contact' && (
              <FamilyContactTab
                profileForm={profileForm}
                setProfileForm={setProfileForm}
                onSaveProfile={handleSaveProfile}
              />
            )}
          </main>
        </div>
>>>>>>> 225c66c (add)
      </div>
    </div>
  );
}
