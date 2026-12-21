import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowDown, ArrowLeft, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import {
  createAuditTemplate,
  fetchAuditTemplateById,
  updateAuditTemplate,
} from '@/services/auditService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

const FREQUENCIES = [
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: '3 Monthly (Quarterly)' },
  { value: 'SIX_MONTHLY', label: '6 Monthly' },
  { value: 'YEARLY', label: 'Yearly' },
];

export function AuditTemplateFormPage() {
  const { templateId } = useParams();
  const isEdit = Boolean(templateId);
  const navigate = useNavigate();
  const { isDemoMode } = useAuth();

  const [title, setTitle] = useState('');
  const [auditType, setAuditType] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState('MONTHLY');
  const [isActive, setIsActive] = useState(true);
  const [sections, setSections] = useState([
    { title: 'Section 1', questions: [{ text: '', guidance: '' }] },
  ]);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    fetchAuditTemplateById(templateId)
      .then((tpl) => {
        if (!active) return;
        setTitle(tpl.title || '');
        setAuditType(tpl.auditType || '');
        setDescription(tpl.description || '');
        setFrequency(tpl.frequency || 'MONTHLY');
        setIsActive(tpl.isActive !== false);
        setSections(
          tpl.sections?.length
            ? tpl.sections.map((s) => ({
                title: s.title || '',
                questions: s.questions?.length
                  ? s.questions.map((q) => ({ text: q.text || '', guidance: q.guidance || '' }))
                  : [{ text: '', guidance: '' }],
              }))
            : [{ title: 'Section 1', questions: [{ text: '', guidance: '' }] }]
        );
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load template.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isEdit, templateId]);

  const moveItem = (arr, index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    return copy;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isDemoMode || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        auditType: auditType.trim(),
        description: description.trim() || null,
        frequency,
        isActive,
        sections: sections.map((sec, sIdx) => ({
          title: sec.title.trim(),
          sortOrder: sIdx,
          questions: sec.questions.map((q, qIdx) => ({
            text: q.text.trim(),
            guidance: q.guidance.trim() || null,
            sortOrder: qIdx,
          })),
        })),
      };
      if (isEdit) {
        await updateAuditTemplate(templateId, payload);
      } else {
        await createAuditTemplate(payload);
      }
      navigate('/audits?tab=templates');
    } catch (err) {
      setError(err.message || 'Unable to save audit template.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading audit template...</p>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Edit Audit Template' : 'Create Audit Template'}
        description="Build reusable sections and questions. Editing a template never changes past audits."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/audits?tab=templates">
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Templates</span>
            </Link>
          </Button>
        }
      />

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Template Details</CardTitle>
            <CardDescription>Title, audit category, and scheduled frequency.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <FormField id="tpl-title" label="Template Title" required>
                <Input
                  id="tpl-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  minLength={3}
                  maxLength={150}
                  required
                  placeholder="e.g. Monthly Medication Audit"
                />
              </FormField>
              <FormField id="tpl-type" label="Audit Type" required>
                <Input
                  id="tpl-type"
                  value={auditType}
                  onChange={(e) => setAuditType(e.target.value)}
                  minLength={2}
                  maxLength={80}
                  required
                  placeholder="e.g. Medication & MAR"
                />
              </FormField>
              <FormField id="tpl-freq" label="Frequency" required>
                <Select id="tpl-freq" value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                  {FREQUENCIES.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
            <FormField id="tpl-desc" label="Description">
              <Textarea
                id="tpl-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                placeholder="Purpose or regulatory scope of this audit template..."
              />
            </FormField>
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-600"
              />
              <span>Active in Audit Schedule</span>
            </label>
          </CardContent>
        </Card>

        <div className="space-y-4">
          {sections.map((sec, sIdx) => (
            <Card key={sIdx}>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1">
                  <FormField id={`sec-title-${sIdx}`} label={`Section ${sIdx + 1} Title`} required>
                    <Input
                      id={`sec-title-${sIdx}`}
                      value={sec.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSections((prev) => prev.map((s, i) => (i === sIdx ? { ...s, title: val } : s)));
                      }}
                      minLength={2}
                      maxLength={150}
                      required
                    />
                  </FormField>
                </div>
                <div className="flex items-center gap-1 pt-5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={sIdx === 0}
                    onClick={() => setSections((prev) => moveItem(prev, sIdx, -1))}
                    aria-label="Move section up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={sIdx === sections.length - 1}
                    onClick={() => setSections((prev) => moveItem(prev, sIdx, 1))}
                    aria-label="Move section down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  {sections.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setSections((prev) => prev.filter((_, i) => i !== sIdx))}
                      aria-label="Remove section"
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {sec.questions.map((q, qIdx) => (
                  <div key={qIdx} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                      <div className="flex-1 space-y-2">
                        <Input
                          value={q.text}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSections((prev) =>
                              prev.map((s, i) =>
                                i === sIdx
                                  ? {
                                      ...s,
                                      questions: s.questions.map((item, j) =>
                                        j === qIdx ? { ...item, text: val } : item
                                      ),
                                    }
                                  : s
                              )
                            );
                          }}
                          minLength={3}
                          maxLength={500}
                          required
                          placeholder={`Question ${qIdx + 1}...`}
                          aria-label={`Section ${sIdx + 1} Question ${qIdx + 1}`}
                        />
                        <Input
                          value={q.guidance}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSections((prev) =>
                              prev.map((s, i) =>
                                i === sIdx
                                  ? {
                                      ...s,
                                      questions: s.questions.map((item, j) =>
                                        j === qIdx ? { ...item, guidance: val } : item
                                      ),
                                    }
                                  : s
                              )
                            );
                          }}
                          maxLength={1000}
                          placeholder="Optional auditor guidance..."
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={qIdx === 0}
                          onClick={() =>
                            setSections((prev) =>
                              prev.map((s, i) =>
                                i === sIdx ? { ...s, questions: moveItem(s.questions, qIdx, -1) } : s
                              )
                            )
                          }
                          aria-label="Move question up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={qIdx === sec.questions.length - 1}
                          onClick={() =>
                            setSections((prev) =>
                              prev.map((s, i) =>
                                i === sIdx ? { ...s, questions: moveItem(s.questions, qIdx, 1) } : s
                              )
                            )
                          }
                          aria-label="Move question down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        {sec.questions.length > 1 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setSections((prev) =>
                                prev.map((s, i) =>
                                  i === sIdx
                                    ? { ...s, questions: s.questions.filter((_, j) => j !== qIdx) }
                                    : s
                                )
                              )
                            }
                            aria-label="Remove question"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setSections((prev) =>
                      prev.map((s, i) =>
                        i === sIdx ? { ...s, questions: [...s.questions, { text: '', guidance: '' }] } : s
                      )
                    )
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Question</span>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setSections((prev) => [
                ...prev,
                { title: `Section ${prev.length + 1}`, questions: [{ text: '', guidance: '' }] },
              ])
            }
          >
            <Plus className="h-4 w-4" />
            <span>Add Section</span>
          </Button>
          <Button type="submit" disabled={isDemoMode || submitting}>
            <Save className="h-4 w-4" />
            <span>{submitting ? 'Saving...' : isEdit ? 'Update Template' : 'Save Template'}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
