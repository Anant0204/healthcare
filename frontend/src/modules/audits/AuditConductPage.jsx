import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Camera, CheckCircle2, Plus } from 'lucide-react';
import {
  addAuditFinding,
  addCustomAuditQuestion,
  answerAuditQuestion,
  completeAudit,
  fetchAuditById,
} from '@/services/auditService';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';

function scoreBadgeVariant(score) {
  if (score === null || score === undefined) return 'neutral';
  if (Number(score) >= 90) return 'teal';
  if (Number(score) >= 75) return 'warning';
  return 'danger';
}

export function AuditConductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isDemoMode } = useAuth();

  const [audit, setAudit] = useState(null);
  const [scoreSummary, setScoreSummary] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  // Question ids whose photo panel is open (loaded only when opened).
  const [openPhotos, setOpenPhotos] = useState({});
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [newQSection, setNewQSection] = useState('');
  const [newQText, setNewQText] = useState('');
  const [addingQ, setAddingQ] = useState(false);
  const [questionFormOpen, setQuestionFormOpen] = useState(false);

  const [findingAnswer, setFindingAnswer] = useState(null);
  const [findingSeverity, setFindingSeverity] = useState('MEDIUM');
  const [findingDesc, setFindingDesc] = useState('');
  const [findingRec, setFindingRec] = useState('');

  const loadAudit = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAuditById(id);
      setAudit(data);
      setScoreSummary(data.scoreSummary || null);
      const map = {};
      for (const a of data.answers || []) {
        map[a.id] = { result: a.result || '', evidence: a.evidence || '' };
      }
      setDrafts(map);
    } catch (err) {
      setError(err.message || 'Unable to load audit.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAudit();
  }, [id]);

  const sections = useMemo(() => {
    if (!audit?.answers) return [];
    const grouped = new Map();
    for (const ans of audit.answers) {
      if (!grouped.has(ans.sectionTitle)) grouped.set(ans.sectionTitle, []);
      grouped.get(ans.sectionTitle).push(ans);
    }
    return Array.from(grouped.entries()).map(([sectionTitle, items]) => ({ sectionTitle, items }));
  }, [audit]);

  const isLocked = Boolean(audit?.signedOffAt) || isDemoMode;

  const saveAnswer = async (answerId, nextResult, nextEvidence) => {
    if (isLocked) return;
    if (nextResult === 'NON_COMPLIANT' && !nextEvidence.trim()) {
      setError('Evidence is required for non-compliant answers before saving.');
      return;
    }
    setSavingId(answerId);
    setError('');
    try {
      const res = await answerAuditQuestion(id, answerId, {
        result: nextResult,
        evidence: nextEvidence.trim() || null,
      });
      setScoreSummary(res.scoreSummary);
      setAudit((prev) =>
        prev
          ? {
              ...prev,
              status: prev.status === 'PLANNED' ? 'IN_PROGRESS' : prev.status,
              answers: prev.answers.map((a) => (a.id === answerId ? res.answer : a)),
            }
          : prev
      );
    } catch (err) {
      setError(err.message || 'Unable to save answer.');
    } finally {
      setSavingId(null);
    }
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (isLocked || addingQ) return;
    setAddingQ(true);
    setError('');
    try {
      await addCustomAuditQuestion(id, {
        sectionTitle: newQSection.trim(),
        questionText: newQText.trim(),
      });
      setNewQText('');
      setQuestionFormOpen(false);
      await loadAudit();
    } catch (err) {
      setError(err.message || 'Unable to add question.');
    } finally {
      setAddingQ(false);
    }
  };

  const handleRaiseFinding = async (e) => {
    e.preventDefault();
    if (!findingAnswer || isLocked) return;
    setError('');
    try {
      await addAuditFinding(id, {
        answerId: findingAnswer.id,
        severity: findingSeverity,
        description: findingDesc.trim(),
        recommendation: findingRec.trim() || null,
      });
      setFindingAnswer(null);
      setFindingDesc('');
      setFindingRec('');
      setSuccess('Finding raised and linked to this answer.');
      await loadAudit();
    } catch (err) {
      setError(err.message || 'Unable to raise finding.');
    }
  };

  const handleComplete = async () => {
    if (isLocked || completing) return;
    setCompleting(true);
    setError('');
    try {
      await completeAudit(id);
      navigate(`/audits/${id}`, { state: { successMessage: 'Audit completed and score recorded.' } });
    } catch (err) {
      setError(err.message || 'Unable to complete audit.');
    } finally {
      setCompleting(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading audit...</p>;
  if (!audit) return <p className="text-sm text-red-700">{error || 'Audit not found.'}</p>;

  const overallScore = scoreSummary?.overall?.scorePercent;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Conduct: ${audit.title}`}
        description={`${audit.auditRef} • ${audit.auditType}`}
        badge={
          <div className="flex flex-wrap gap-2">
            <Badge variant="neutral">{audit.status}</Badge>
            <Badge variant={scoreBadgeVariant(overallScore)}>
              Score: {overallScore !== null && overallScore !== undefined ? `${overallScore}%` : 'N/A'}
            </Badge>
          </div>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to={`/audits/${id}`}>
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Audit</span>
              </Link>
            </Button>
            {!isLocked && (
              <Button variant="outline" size="sm" onClick={() => { setError(''); setQuestionFormOpen(true); }}>
                <Plus className="h-4 w-4" />
                <span>Add Custom Question</span>
              </Button>
            )}
            {!isLocked && (
              <Button size="sm" onClick={handleComplete} disabled={completing}>
                <CheckCircle2 className="h-4 w-4" />
                <span>{completing ? 'Completing...' : 'Complete Audit'}</span>
              </Button>
            )}
          </div>
        }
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

      {sections.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-slate-600">
            No questions on this audit yet. Add a section and question below to begin.
          </CardContent>
        </Card>
      ) : (
        sections.map((sec) => {
          const secScore = scoreSummary?.sections?.find((s) => s.sectionTitle === sec.sectionTitle);
          return (
            <Card key={sec.sectionTitle}>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{sec.sectionTitle}</CardTitle>
                  <CardDescription>{sec.items.length} questions</CardDescription>
                </div>
                {secScore && (
                  <Badge variant={scoreBadgeVariant(secScore.scorePercent)}>
                    {secScore.scorePercent !== null && secScore.scorePercent !== undefined
                      ? `${secScore.scorePercent}%`
                      : 'N/A'}
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {sec.items.map((ans, idx) => {
                  const draft = drafts[ans.id] || { result: '', evidence: '' };
                  return (
                    <div key={ans.id} className="rounded-lg border border-slate-200 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-navy-900">
                          {idx + 1}. {ans.questionText}
                        </p>
                        {savingId === ans.id && <span className="text-xs text-slate-400">Saving...</span>}
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {[
                          { value: 'COMPLIANT', label: 'Compliant', activeCls: 'bg-emerald-600 text-white border-emerald-600' },
                          { value: 'NON_COMPLIANT', label: 'Non-compliant', activeCls: 'bg-red-600 text-white border-red-600' },
                          { value: 'NOT_APPLICABLE', label: 'N/A', activeCls: 'bg-slate-700 text-white border-slate-700' },
                        ].map((opt) => {
                          const active = draft.result === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={isLocked}
                              onClick={() => {
                                setDrafts((p) => ({ ...p, [ans.id]: { ...draft, result: opt.value } }));
                                saveAnswer(ans.id, opt.value, draft.evidence);
                              }}
                              className={`min-h-[44px] rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                                active ? opt.activeCls : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <FormField
                        id={`ev-${ans.id}`}
                        label="Evidence / Comments"
                        required={draft.result === 'NON_COMPLIANT'}
                      >
                        <Textarea
                          id={`ev-${ans.id}`}
                          rows={2}
                          disabled={isLocked}
                          value={draft.evidence}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDrafts((p) => ({ ...p, [ans.id]: { ...draft, evidence: val } }));
                          }}
                          onBlur={() => {
                            if (draft.result) saveAnswer(ans.id, draft.result, draft.evidence);
                          }}
                          placeholder="Document evidence, observations, or findings..."
                        />
                      </FormField>

                      <div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-expanded={Boolean(openPhotos[ans.id])}
                          onClick={() => setOpenPhotos((p) => ({ ...p, [ans.id]: !p[ans.id] }))}
                        >
                          <Camera className="h-4 w-4" />
                          <span>{openPhotos[ans.id] ? 'Hide photos' : 'Photos'}</span>
                        </Button>
                        {openPhotos[ans.id] && (
                          <div className="mt-2">
                            <AttachmentsPanel
                              entityType="AUDIT_ANSWER"
                              entityId={ans.id}
                              title="Question photos"
                              accept="images"
                              categories={[{ value: 'PHOTO', label: 'Photo' }]}
                              defaultCategory="PHOTO"
                              canEdit={!isLocked}
                            />
                          </div>
                        )}
                      </div>

                      {draft.result === 'NON_COMPLIANT' && !isLocked && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setFindingAnswer(ans);
                              setFindingSeverity('MEDIUM');
                              setFindingDesc(draft.evidence || ans.questionText);
                              setFindingRec('');
                            }}
                          >
                            Raise finding
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })
      )}

      <Drawer
        open={Boolean(findingAnswer) && !isLocked}
        onClose={() => setFindingAnswer(null)}
        busy={false}
        title={`Raise Finding for: ${findingAnswer?.questionText || ''}`}
      >
        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
            <form onSubmit={handleRaiseFinding} className="space-y-3">
              <FormField id="rf-sev" label="Severity" required>
                <Select id="rf-sev" value={findingSeverity} onChange={(e) => setFindingSeverity(e.target.value)}>
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="CRITICAL">CRITICAL</option>
                </Select>
              </FormField>
              <FormField id="rf-desc" label="Finding Description" required>
                <Textarea
                  id="rf-desc"
                  rows={2}
                  value={findingDesc}
                  onChange={(e) => setFindingDesc(e.target.value)}
                  minLength={5}
                  required
                />
              </FormField>
              <FormField id="rf-rec" label="Recommendation">
                <Textarea id="rf-rec" rows={2} value={findingRec} onChange={(e) => setFindingRec(e.target.value)} />
              </FormField>
              <div className="flex gap-2">
                <Button type="submit" size="sm">Save Finding</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setFindingAnswer(null)}>
                  Cancel
                </Button>
              </div>
            </form>
      </Drawer>

      <Drawer
        open={questionFormOpen && !isLocked}
        onClose={() => setQuestionFormOpen(false)}
        busy={addingQ}
        title="Add Custom Question to This Audit"
      >
        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
            <form onSubmit={handleAddQuestion} className="grid grid-cols-1 gap-3">
              <Input
                value={newQSection}
                onChange={(e) => setNewQSection(e.target.value)}
                minLength={2}
                required
                placeholder="Section title..."
                aria-label="Custom section title"
              />
              <Input
                value={newQText}
                onChange={(e) => setNewQText(e.target.value)}
                minLength={3}
                required
                placeholder="Question text..."
                aria-label="Custom question text"
              />
              <Button type="submit" variant="outline" disabled={addingQ}>
                <Plus className="h-4 w-4" />
                <span>{addingQ ? 'Adding...' : 'Add Question'}</span>
              </Button>
            </form>
      </Drawer>
    </div>
  );
}
