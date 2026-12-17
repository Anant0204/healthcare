import React from 'react';
import { Loader2, Send } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

export function FamilyMessagesTab({
  tabLoading,
  conversations,
  activeConvId,
  messages,
  msgForm,
  setMsgForm,
  onSelectConversation,
  onResetConversation,
  onSendMessage,
}) {
  return (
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
          ) : conversations.length === 0 ? (
            <p className="text-sm text-slate-500">No conversations started yet.</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectConversation(c.id)}
                className={`w-full min-h-[44px] rounded-xl border p-3 text-left transition-colors ${
                  activeConvId === c.id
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
                  className={`rounded-xl p-2.5 text-xs ${
                    m.senderType === 'FAMILY'
                      ? 'bg-teal-600 text-white ml-6'
                      : 'bg-white border border-slate-200 text-slate-800 mr-6'
                  }`}
                >
                  <p>{m.body}</p>
                </div>
              ))}
            </div>
          )}
          <form onSubmit={onSendMessage} className="space-y-3">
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
                <Button type="button" variant="outline" onClick={onResetConversation}>
                  New Topic
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

