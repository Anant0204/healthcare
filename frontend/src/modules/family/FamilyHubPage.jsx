import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Send,
  ThumbsUp,
} from 'lucide-react';
import {
  staffFetchConversation,
  staffFetchFamilyFeedback,
  staffFetchFamilyInbox,
  staffReplyConversation,
  staffRespondFamilyFeedback,
} from '@/services/familyPortalService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

function formatDateTime(value) {
  if (!value) return '--';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '--' : d.toLocaleString();
}

export function FamilyHubPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canReply = hasPermission('service_users:edit') && !isDemoMode;

  const [activeTab, setActiveTab] = useState('messages');
  const [conversations, setConversations] = useState([]);
  const [feedbackItems, setFeedbackItems] = useState([]);
  const [selectedConvId, setSelectedConvId] = useState('');
  const [activeConv, setActiveConv] = useState(null);
  const [convLoading, setConvLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const [respondingId, setRespondingId] = useState('');
  const [responseForms, setResponseForms] = useState({});
  const [savingFeedbackId, setSavingFeedbackId] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [inboxRes, fbRes] = await Promise.all([
        staffFetchFamilyInbox(),
        staffFetchFamilyFeedback(),
      ]);
      setConversations(inboxRes.data?.items || []);
      setFeedbackItems(fbRes.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load Family Hub.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openConversation = async (convId) => {
    setSelectedConvId(convId);
    setConvLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await staffFetchConversation(convId);
      setActiveConv(res.data?.conversation || null);
    } catch (err) {
      setError(err.message || 'Unable to open conversation.');
    } finally {
      setConvLoading(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!canReply || !selectedConvId || !replyText.trim()) return;
    setSendingReply(true);
    setError('');
    setSuccess('');
    try {
      await staffReplyConversation(selectedConvId, { body: replyText.trim() });
      setReplyText('');
      setSuccess('Reply sent to family member.');
      await Promise.all([openConversation(selectedConvId), loadAll()]);
    } catch (err) {
      setError(err.message || 'Unable to send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleRespondFeedback = async (itemId) => {
    if (!canReply) return;
    const form = responseForms[itemId] || {};
    if (!form.staffResponse?.trim()) {
      setError('Please enter a response before saving.');
      return;
    }
    setSavingFeedbackId(itemId);
    setError('');
    setSuccess('');
    try {
      await staffRespondFamilyFeedback(itemId, {
        status: form.status || 'RESPONDED',
        staffResponse: form.staffResponse.trim(),
      });
      setRespondingId('');
      setSuccess('Response saved and shared with the family member.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to save response.');
    } finally {
      setSavingFeedbackId('');
    }
  };

  const unreadMessagesCount = conversations.filter((c) => {
    const latest = c.messages?.[0];
    return latest && latest.senderType === 'FAMILY' && !latest.readByStaffAt;
  }).length;

  const openFeedbackCount = feedbackItems.filter(
    (f) => f.status === 'OPEN' || f.status === 'IN_REVIEW'
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Family Hub"
        description="Inbox for authorised family messages, compliments, suggestions, and concerns."
        badge={
          <Badge variant="teal">
            {unreadMessagesCount + openFeedbackCount} Open
          </Badge>
        }
      />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={activeTab === 'messages' ? 'default' : 'outline'}
          onClick={() => setActiveTab('messages')}
          className="min-h-[44px] gap-2"
        >
          <MessageSquare className="h-4 w-4" />
          <span>Messages</span>
          {unreadMessagesCount > 0 && <Badge variant="danger">{unreadMessagesCount}</Badge>}
        </Button>
        <Button
          type="button"
          variant={activeTab === 'feedback' ? 'default' : 'outline'}
          onClick={() => setActiveTab('feedback')}
          className="min-h-[44px] gap-2"
        >
          <ThumbsUp className="h-4 w-4" />
          <span>Feedback &amp; Concerns</span>
          {openFeedbackCount > 0 && <Badge variant="warning">{openFeedbackCount}</Badge>}
        </Button>
      </div>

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

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
          <span>Loading Family Hub...</span>
        </div>
      ) : activeTab === 'messages' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Family Conversations</CardTitle>
              <CardDescription>Scoped to your authorised service users.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {conversations.length === 0 ? (
                <p className="text-sm text-slate-500">No family conversations yet.</p>
              ) : (
                conversations.map((c) => {
                  const latest = c.messages?.[0];
                  const isUnread = latest && latest.senderType === 'FAMILY' && !latest.readByStaffAt;
                  const fam = c.link?.familyAccount;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => openConversation(c.id)}
                      className={`w-full min-h-[44px] rounded-lg border p-3 text-left transition-colors ${
                        selectedConvId === c.id
                          ? 'border-teal-500 bg-teal-50/60'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-sm text-navy-900">{c.subject}</p>
                        {isUnread && <Badge variant="danger">Unread</Badge>}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {c.serviceUser?.firstName} {c.serviceUser?.lastName} ({c.serviceUser?.referenceCode}) •{' '}
                        {fam ? `${fam.firstName} ${fam.lastName}` : 'Family member'}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-1">{latest?.body || 'No messages'}</p>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{activeConv ? activeConv.subject : 'Select a Conversation'}</CardTitle>
              {activeConv && (
                <CardDescription>
                  {activeConv.serviceUser?.firstName} {activeConv.serviceUser?.lastName} •{' '}
                  {activeConv.link?.familyAccount?.firstName} {activeConv.link?.familyAccount?.lastName}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {convLoading ? (
                <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                  <span>Loading thread...</span>
                </div>
              ) : !activeConv ? (
                <p className="text-sm text-slate-500">Select a conversation on the left to read and reply.</p>
              ) : (
                <>
                  <div className="max-h-72 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
                    {(activeConv.messages || []).map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-lg p-2.5 text-xs ${
                          m.senderType === 'STAFF'
                            ? 'bg-teal-600 text-white ml-6'
                            : 'bg-white border border-slate-200 text-slate-800 mr-6'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between opacity-80 text-[10px]">
                          <span className="font-semibold">
                            {m.senderType === 'STAFF' ? 'Care Team' : 'Family Member'}
                          </span>
                          <span>{formatDateTime(m.createdAt)}</span>
                        </div>
                        <p className="whitespace-pre-line">{m.body}</p>
                      </div>
                    ))}
                  </div>

                  {canReply ? (
                    <form onSubmit={handleSendReply} className="space-y-3">
                      <FormField id="hub-reply" label="Reply to Family" required>
                        <Textarea
                          id="hub-reply"
                          rows={3}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Write a clear, supportive reply..."
                          required
                        />
                      </FormField>
                      <Button type="submit" disabled={sendingReply} className="min-h-[44px] gap-1.5">
                        <Send className="h-4 w-4" />
                        <span>{sendingReply ? 'Sending...' : 'Send Reply'}</span>
                      </Button>
                    </form>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Read-only view (requires Service User Edit permission and non-demo account to reply).
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Feedback &amp; Concerns</CardTitle>
            <CardDescription>Review compliments, suggestions, questions, and concerns raised by families.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {feedbackItems.length === 0 ? (
              <p className="text-sm text-slate-500">No feedback or concerns submitted yet.</p>
            ) : (
              feedbackItems.map((item) => {
                const fam = item.link?.familyAccount;
                const isEditing = respondingId === item.id;
                const form = responseForms[item.id] || {
                  status: item.status === 'OPEN' ? 'RESPONDED' : item.status,
                  staffResponse: item.staffResponse || '',
                };
                return (
                  <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={item.type === 'CONCERN' ? 'danger' : 'teal'}>{item.type}</Badge>
                        <Badge variant={item.status === 'OPEN' ? 'warning' : 'neutral'}>{item.status}</Badge>
                        <span className="font-semibold text-sm text-navy-900">{item.subject}</span>
                      </div>
                      <span className="text-xs text-slate-400">{formatDateTime(item.createdAt)}</span>
                    </div>

                    <p className="text-xs text-slate-500">
                      {item.serviceUser?.firstName} {item.serviceUser?.lastName} •{' '}
                      {fam ? `${fam.firstName} ${fam.lastName}` : 'Family member'}
                    </p>
                    <p className="text-sm text-slate-700 whitespace-pre-line">{item.description}</p>

                    {item.staffResponse && (
                      <div className="rounded-lg bg-teal-50 p-2.5 text-xs text-teal-900">
                        <span className="font-semibold">Staff Response:</span> {item.staffResponse}
                      </div>
                    )}

                    {canReply && (
                      <div className="pt-1">
                        {!isEditing ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRespondingId(item.id);
                              setResponseForms((prev) => ({
                                ...prev,
                                [item.id]: {
                                  status: item.status === 'OPEN' ? 'RESPONDED' : item.status,
                                  staffResponse: item.staffResponse || '',
                                },
                              }));
                            }}
                            className="min-h-[44px]"
                          >
                            {item.staffResponse ? 'Update Response' : 'Respond'}
                          </Button>
                        ) : (
                          <div className="mt-2 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <FormField id={`fb-status-${item.id}`} label="Status">
                              <Select
                                id={`fb-status-${item.id}`}
                                value={form.status}
                                onChange={(e) =>
                                  setResponseForms((prev) => ({
                                    ...prev,
                                    [item.id]: { ...form, status: e.target.value },
                                  }))
                                }
                              >
                                <option value="IN_REVIEW">In Review</option>
                                <option value="RESPONDED">Responded</option>
                                <option value="CLOSED">Closed</option>
                              </Select>
                            </FormField>
                            <FormField id={`fb-resp-${item.id}`} label="Staff Response" required>
                              <Textarea
                                id={`fb-resp-${item.id}`}
                                rows={3}
                                value={form.staffResponse}
                                onChange={(e) =>
                                  setResponseForms((prev) => ({
                                    ...prev,
                                    [item.id]: { ...form, staffResponse: e.target.value },
                                  }))
                                }
                              />
                            </FormField>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                size="sm"
                                disabled={savingFeedbackId === item.id}
                                onClick={() => handleRespondFeedback(item.id)}
                                className="min-h-[44px]"
                              >
                                {savingFeedbackId === item.id ? 'Saving...' : 'Save Response'}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setRespondingId('')}
                                className="min-h-[44px]"
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
