import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  HeartHandshake,
  Bell,
  CalendarClock,
  MessageSquare,
  Sparkles,
  ThumbsUp,
  HelpCircle,
  User,
  LogOut,
  AlertCircle,
  CheckCircle2,
  LayoutDashboard,
  ClipboardList,
  Loader2,
  ArrowLeft,
  FileText,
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
  fetchFamilyDocumentUrl,
  fetchFamilyFeedback,
  fetchFamilyMessages,
  fetchFamilyNotifications,
  familyLogout,
  familyRefresh,
  markFamilyNotificationRead,
  sendFamilyMessage,
  updateFamilyProfile,
} from '@/services/familyPortalService';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { BeaumontLogo } from '@/components/common/BeaumontLogo';
import { FamilyOverviewTab } from './FamilyOverviewTab';
import { FamilySharedRecordsTab } from './FamilySharedRecordsTab';
import { FamilyMessagesTab } from './FamilyMessagesTab';
import { FamilyContactTab, FamilyFeedbackTab, FamilyNotificationsTab } from './FamilyEngagementTabs';

const NAV_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'updates', label: 'Care Updates', icon: Sparkles, perm: 'CARE_UPDATES' },
  { id: 'appointments', label: 'Appointments', icon: CalendarClock, perm: 'APPOINTMENTS' },
  { id: 'care-plans', label: 'Care Plans', icon: HeartHandshake, perm: 'CARE_PLANS' },
  { id: 'activities', label: 'Activities', icon: Sparkles, perm: 'ACTIVITIES' },
  { id: 'messages', label: 'Messages', icon: MessageSquare, perm: 'MESSAGES' },
  { id: 'documents', label: 'Documents', icon: FileText, perm: 'DOCUMENTS' },
  { id: 'feedback', label: 'Compliments', icon: ThumbsUp, perm: 'FEEDBACK' },
  { id: 'concerns', label: 'Complaints', icon: HelpCircle, perm: 'CONCERNS' },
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
    icon: HeartHandshake,
    perm: 'CARE_PLANS',
    circleClass: 'bg-blue-600 text-white',
    ringClass: 'group-hover:ring-blue-100',
  },
  {
    id: 'activities',
    title: 'Activities & Social',
    description: 'Social events & daily engagement',
    icon: Sparkles,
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
  {
    id: 'documents',
    title: 'Documents',
    description: 'Shared care reports & letters',
    icon: FileText,
    perm: 'DOCUMENTS',
    circleClass: 'bg-slate-700 text-white',
    ringClass: 'group-hover:ring-slate-200',
  },
  {
    id: 'feedback',
    title: 'Compliments',
    description: 'Share compliments & suggestions',
    icon: ThumbsUp,
    perm: 'FEEDBACK',
    circleClass: 'bg-purple-600 text-white',
    ringClass: 'group-hover:ring-purple-100',
  },
  {
    id: 'concerns',
    title: 'Complaints',
    description: 'Make a complaint or ask a question',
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
  const cleanFirst = String(firstName).replace(/[^a-zA-Z]/g, '');
  const cleanLast = String(lastName).replace(/[^a-zA-Z]/g, '');
  if (cleanFirst && cleanLast) {
    return `${cleanFirst[0]}${cleanLast[0]}`.toUpperCase();
  }
  const letters = `${cleanFirst}${cleanLast}`;
  return letters.slice(0, 2).toUpperCase() || 'FR';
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
      setSuccess(isConcern ? 'Your complaint has been sent to the management team.' : 'Thank you for your feedback.');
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
    <div className="min-h-screen bg-slate-50/70 text-base">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleSelectSection('overview')}
              className="flex min-h-[44px] items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-lg"
            >
              <BeaumontLogo size={40} variant="light" className="shrink-0" />
              <div>
                <h1 className="text-base font-bold text-navy-900 sm:text-lg">
                  Beaumont Connect Family Portal
                </h1>
                <p className="text-sm text-slate-600">
                  Welcome back, <span className="font-medium text-navy-900">{acc?.firstName} {acc?.lastName}</span>
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2 sm:hidden">
              <button
                type="button"
                onClick={() => handleSelectSection('notifications')}
                aria-label="Notifications"
                title="Notifications"
                className="relative flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-teal-50 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <Bell className="h-5 w-5" />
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
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-teal-50 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <User className="h-5 w-5" />
              </button>
              <Button variant="outline" size="sm" onClick={handleLogout} aria-label="Sign Out" className="min-h-[44px] min-w-[44px]">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex w-full items-center gap-2.5 sm:w-auto sm:gap-3">
            {links.length === 1 && (
              <div className="inline-flex min-h-[44px] items-center rounded-lg border border-teal-200 bg-teal-50/70 px-3.5 py-2 text-sm font-medium text-navy-900">
                <span className="text-slate-500 mr-1.5">Relative:</span>
                <span className="text-teal-800 font-semibold">
                  {links[0].serviceUser.firstName} {links[0].serviceUser.lastName}
                </span>
              </div>
            )}
            {links.length > 1 && (
              <Select
                aria-label="Select relative"
                value={selectedSuId}
                onChange={(e) => {
                  setSelectedSuId(e.target.value);
                  setActiveConvId('');
                }}
                className="min-h-[44px] w-full sm:w-64 text-base sm:text-sm"
              >
                {links.map((l) => (
                  <option key={l.serviceUser.id} value={l.serviceUser.id}>
                    {l.serviceUser.firstName} {l.serviceUser.lastName}
                  </option>
                ))}
              </Select>
            )}

            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSelectSection('notifications')}
                aria-label="Notifications"
                title="Notifications"
                className="relative flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-teal-50 hover:text-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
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
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-teal-50 hover:text-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <User className="h-4 w-4" />
              </button>

              <Button variant="outline" size="sm" onClick={handleLogout} className="min-h-[44px] gap-1.5">
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <main className="min-w-0 space-y-6">
          {activeTab !== 'overview' && (
            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSelectSection('overview')}
                className="min-h-[44px] gap-1.5"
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
            activeTab === 'activities' ||
            activeTab === 'documents') && (
            <FamilySharedRecordsTab
              title={currentTabMeta?.label}
              currentLink={currentLink}
              tabLoading={tabLoading}
              tabData={tabData}
              formatDate={formatDate}
              formatDateTime={formatDateTime}
              onOpenDocument={
                activeTab === 'documents'
                  ? async (doc) => {
                      // No 'noopener' here: with it, window.open returns null and the tab can't be
                      // pointed at the file. Detach the opener manually instead.
                      const tab = window.open('', '_blank');
                      if (tab) tab.opener = null;
                      try {
                        const res = await fetchFamilyDocumentUrl(selectedSuId, doc.id);
                        const url = res?.data?.url;
                        if (url && tab) {
                          tab.location.href = url;
                        } else if (tab) {
                          tab.close();
                        }
                      } catch (err) {
                        if (tab) tab.close();
                        setError(err.message || 'Unable to open document.');
                      }
                    }
                  : undefined
              }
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
    </div>
  );
}
