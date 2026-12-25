'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useMathRender } from '@/hooks/useMathRender';
import { preprocessMathText, parseAnswerList, resolveOptionDisplayText, getOptionText } from '@/lib/questionTypes';
import QuestionDisplay from '@/components/QuestionDisplay';

interface StudentSelfReflectionModalProps {
  examId: string;
  examName?: string;
  onSuccess: () => void;
  onClose: () => void;
}

export default function StudentSelfReflectionModal({
  examId,
  examName,
  onSuccess,
  onClose
}: StudentSelfReflectionModalProps) {
  const { firebaseUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewData, setReviewData] = useState<any>(null);
  const [wrongAnswers, setWrongAnswers] = useState<any[]>([]);
  const [unattemptedQuestions, setUnattemptedQuestions] = useState<any[]>([]);
  const [reviewedQuestions, setReviewedQuestions] = useState<Set<number>>(new Set());
  const [selectedReasons, setSelectedReasons] = useState<{ [key: number]: string }>({});
  const [studentExplanations, setStudentExplanations] = useState<{ [key: number]: string }>({});
  const [filterTab, setFilterTab] = useState<'all' | 'incorrect' | 'unanswered'>('all');
  const [submitting, setSubmitting] = useState(false);

  useMathRender([reviewData, filterTab]);

  // Prevent background page scroll from hijacking touch scroll inside the modal
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    if (!examId || !firebaseUser) return;
    let isMounted = true;

    async function loadReflectionData() {
      setLoading(true);
      setError('');
      try {
        const idToken = await firebaseUser!.getIdToken();
        const res = await fetch(`/api/student/results?id=${encodeURIComponent(examId)}`, {
          headers: { 'Authorization': `Bearer ${idToken}` }
        });

        if (!res.ok) {
          throw new Error('Failed to load exam details for self-reflection.');
        }

        const data = await res.json();
        if (!isMounted) return;

        setReviewData(data);

        // Compile incorrect & unattempted items
        const wrongList: any[] = [];
        const unattemptedList: any[] = [];

        (data.questions || []).forEach((q: any, idx: number) => {
          const userAns = q.userAnswer;
          const isBlank = userAns === undefined || userAns === null || userAns === '' || userAns === '[]' || userAns === '[""]';
          if (isBlank) {
            unattemptedList.push({
              ...q,
              questionText: q.text || q.questionText,
              userAnswer: '',
              correctAnswer: q.correctAnswer || (q.correctAnswers ? q.correctAnswers.join(', ') : ''),
              type: q.type || 'OSC',
              category: 'unanswered',
              qIndex: idx
            });
          } else if (!q.isCorrect) {
            wrongList.push({
              ...q,
              questionText: q.text || q.questionText,
              userAnswer: q.userAnswer,
              correctAnswer: q.correctAnswer || (q.correctAnswers ? q.correctAnswers.join(', ') : ''),
              type: q.type || 'OSC',
              category: 'incorrect',
              qIndex: idx
            });
          }
        });

        setWrongAnswers(wrongList);
        setUnattemptedQuestions(unattemptedList);
      } catch (err: any) {
        if (isMounted) setError(err.message || 'Error loading reflection items');
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadReflectionData();
    return () => { isMounted = false; };
  }, [examId, firebaseUser]);

  const questionsToReview = [
    ...wrongAnswers.map((w, idx) => ({ ...w, globalIdx: idx, category: 'incorrect' })),
    ...unattemptedQuestions.map((u, idx) => ({ ...u, globalIdx: wrongAnswers.length + idx, category: 'unanswered' }))
  ];

  const filteredQuestions = questionsToReview.filter(q => {
    if (filterTab === 'incorrect') return q.category === 'incorrect';
    if (filterTab === 'unanswered') return q.category === 'unanswered';
    return true;
  });

  const totalToReview = questionsToReview.length;
  const reviewedCount = reviewedQuestions.size;
  const isAllReviewed = totalToReview > 0 && questionsToReview.every(q => {
    const hasReason = Boolean(selectedReasons[q.globalIdx]);
    const hasExplanation = (studentExplanations[q.globalIdx] || '').trim().length >= 25;
    return hasReason && hasExplanation && reviewedQuestions.has(q.globalIdx);
  });

  const handleSubmitReflection = async () => {
    if (!isAllReviewed || submitting || !firebaseUser) return;
    setSubmitting(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await fetch('/api/student/exams', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          examId,
          wrongAnswerReasons: selectedReasons,
          studentExplanations: studentExplanations
        })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Failed to submit self-reflection');
      }

      onSuccess();
    } catch (err: any) {
      alert(`Error submitting self-reflection: ${err.message || err}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.78)',
      backdropFilter: 'blur(6px)',
      WebkitBackdropFilter: 'blur(6px)',
      zIndex: 25000,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '12px',
      overflow: 'hidden',
      overscrollBehavior: 'contain'
    }}>
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border-light)',
        borderRadius: '18px',
        maxWidth: '820px',
        width: '100%',
        maxHeight: '90dvh',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        boxShadow: 'var(--shadow-xl)'
      }}>
        {/* Header */}
        <div style={{
          padding: '14px 18px',
          borderBottom: '1px solid var(--border-light)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--surface-2)',
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '20px' }}>📝</span>
            <div>
              <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: 'var(--text)' }}>
                Exam Mistake Self-Reflection
              </h4>
              <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)' }}>
                Review and categorize your mistakes to unlock your next exams.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: '18px',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '4px 8px'
            }}
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div style={{
          padding: '16px 18px',
          overflowY: 'auto',
          overflowX: 'hidden',
          flex: '1 1 auto',
          minHeight: 0,
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain'
        }}>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '50px 0', gap: '12px' }}>
              <div className="spinner"></div>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Loading mistake reflection set...</p>
            </div>
          ) : error ? (
            <div className="alert-box alert-box-danger" style={{ display: 'block', margin: '20px 0' }}>
              {error}
            </div>
          ) : totalToReview === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <div style={{ fontSize: '40px' }}>🎉</div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text)' }}>No Mistakes Recorded!</h3>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: '400px', margin: 0 }}>
                You answered all questions correctly in this exam.
              </p>
              <button
                className="btn btn-primary"
                onClick={handleSubmitReflection}
                disabled={submitting}
                style={{ marginTop: '10px' }}
              >
                {submitting ? 'Submitting...' : '✓ Complete Sign-Off'}
              </button>
            </div>
          ) : (
            <>
              {/* Exam Info Summary Bar */}
              <div style={{
                background: 'var(--surface-2)',
                padding: '10px 16px',
                borderRadius: 'var(--radius)',
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: '12px 20px',
                marginBottom: '16px',
                border: '1px solid var(--border-light)',
                color: 'var(--text)',
                fontSize: '11.5px'
              }}>
                <div><strong style={{ color: 'var(--text-muted)' }}>Exam:</strong> {reviewData?.examName || examName || examId}</div>
                <div><strong style={{ color: 'var(--text-muted)' }}>Score:</strong> {reviewData?.score} / {reviewData?.totalMarks} ({reviewData?.percentage}%)</div>
                <div><strong style={{ color: 'var(--text-muted)' }}>Mistakes to Reflect:</strong> <span style={{ color: 'var(--danger)', fontWeight: 700 }}>{totalToReview}</span></div>
              </div>

              {/* Filter Tabs Bar */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px' }}>
                <button
                  onClick={() => setFilterTab('all')}
                  style={{
                    padding: '5px 12px',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    borderRadius: 'var(--radius-sm)',
                    border: filterTab === 'all' ? '1px solid var(--accent)' : '1px solid var(--border-light)',
                    background: filterTab === 'all' ? 'var(--accent-soft)' : 'transparent',
                    color: filterTab === 'all' ? 'var(--accent)' : 'var(--text-muted)',
                    cursor: 'pointer'
                  }}
                >
                  All ({totalToReview})
                </button>
                <button
                  onClick={() => setFilterTab('incorrect')}
                  style={{
                    padding: '5px 12px',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    borderRadius: 'var(--radius-sm)',
                    border: filterTab === 'incorrect' ? '1px solid var(--danger)' : '1px solid var(--border-light)',
                    background: filterTab === 'incorrect' ? 'var(--danger-bg)' : 'transparent',
                    color: filterTab === 'incorrect' ? 'var(--danger)' : 'var(--text-muted)',
                    cursor: 'pointer'
                  }}
                >
                  Incorrect ({wrongAnswers.length})
                </button>
                <button
                  onClick={() => setFilterTab('unanswered')}
                  style={{
                    padding: '5px 12px',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    borderRadius: 'var(--radius-sm)',
                    border: filterTab === 'unanswered' ? '1px solid var(--warning)' : '1px solid var(--border-light)',
                    background: filterTab === 'unanswered' ? 'var(--warning-bg)' : 'transparent',
                    color: filterTab === 'unanswered' ? 'var(--warning)' : 'var(--text-muted)',
                    cursor: 'pointer'
                  }}
                >
                  Unanswered ({unattemptedQuestions.length})
                </button>
              </div>

              {/* Reflection Questions List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {filteredQuestions.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: '12px' }}>
                    No questions in this filter tab.
                  </div>
                ) : (
                  filteredQuestions.map((qItem) => {
                    const isUnanswered = !qItem.userAnswer || qItem.userAnswer === 'UNANSWERED' || qItem.isUnanswered;
                    const isUnderstood = reviewedQuestions.has(qItem.globalIdx);
                    const explanation = qItem.explanation || qItem.solution || '';
                    const currentReason = selectedReasons[qItem.globalIdx];

                    return (
                      <div
                        key={qItem.globalIdx}
                        style={{
                          padding: '14px 16px',
                          borderRadius: 'var(--radius)',
                          border: isUnderstood ? '1px solid var(--success-border, rgba(46, 204, 113, 0.4))' : '1px solid var(--border-light)',
                          background: isUnderstood ? 'var(--success-bg, rgba(46, 204, 113, 0.04))' : 'var(--surface)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontWeight: 700, color: 'var(--text)' }}>Question {qItem.qIndex !== undefined ? qItem.qIndex + 1 : qItem.globalIdx + 1}</span>
                            {currentReason && (
                              <span style={{ background: 'var(--warning-bg)', color: 'var(--warning)', padding: '2px 6px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 'bold' }}>
                                ⚠️ Reason: {currentReason}
                              </span>
                            )}
                          </div>
                          <span style={{
                            fontWeight: 'bold',
                            fontSize: '10px',
                            padding: '2px 8px',
                            borderRadius: '12px',
                            background: isUnanswered ? 'var(--surface-3)' : 'var(--danger-bg)',
                            color: isUnanswered ? 'var(--text-muted)' : 'var(--danger)'
                          }}>
                            {isUnanswered ? 'UNANSWERED' : 'INCORRECT'}
                          </span>
                        </div>

                        {/* Question Details via SSOT QuestionDisplay */}
                        <QuestionDisplay
                          mode="review"
                          question={{
                            text: qItem.questionText || '',
                            type: qItem.type,
                            options: qItem.options,
                            correctAnswer: getOptionText(qItem, qItem.correctAnswer) || qItem.correctAnswer,
                            userAnswer: isUnanswered ? '' : (getOptionText(qItem, qItem.userAnswer) || qItem.userAnswer),
                            solution: explanation,
                            isCorrect: false
                          }}
                          isCorrect={false}
                          userAnswer={isUnanswered ? '' : (getOptionText(qItem, qItem.userAnswer) || qItem.userAnswer)}
                          correctAnswer={getOptionText(qItem, qItem.correctAnswer) || qItem.correctAnswer}
                          explanation={explanation}
                        />

                        {/* Error Reason Classification Box */}
                        <div style={{
                          marginTop: '6px',
                          border: '1px solid var(--border-light)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '10px 12px',
                          background: 'var(--surface-2)'
                        }}>
                          <span style={{ fontSize: '11px', fontWeight: 'bold', display: 'block', marginBottom: '6px', color: 'var(--text)' }}>
                            Select your error reason:
                          </span>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {['Reading Errors', 'Time Management', 'Over-Thinking'].map(reason => {
                                const isSelected = selectedReasons[qItem.globalIdx] === reason;
                                return (
                                  <button
                                    key={reason}
                                    type="button"
                                    onClick={() => setSelectedReasons(prev => ({ ...prev, [qItem.globalIdx]: reason }))}
                                    style={{
                                      flex: '1 1 95px',
                                      padding: '8px 6px',
                                      fontSize: '11px',
                                      borderRadius: 'var(--radius-sm)',
                                      border: isSelected ? '1px solid var(--accent)' : '1px solid var(--border-light)',
                                      background: isSelected ? 'var(--accent-soft)' : 'var(--surface)',
                                      color: isSelected ? 'var(--accent)' : 'var(--text-muted)',
                                      fontWeight: isSelected ? 700 : 500,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    {reason}
                                  </button>
                                );
                              })}
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {['Calculation / Slip', 'Need Concept Revision', 'Other'].map(reason => {
                                const isSelected = selectedReasons[qItem.globalIdx] === reason;
                                return (
                                  <button
                                    key={reason}
                                    type="button"
                                    onClick={() => setSelectedReasons(prev => ({ ...prev, [qItem.globalIdx]: reason }))}
                                    style={{
                                      flex: '1 1 95px',
                                      padding: '8px 6px',
                                      fontSize: '11px',
                                      borderRadius: 'var(--radius-sm)',
                                      border: isSelected ? '1px solid var(--accent)' : '1px solid var(--border-light)',
                                      background: isSelected ? 'var(--accent-soft)' : 'var(--surface)',
                                      color: isSelected ? 'var(--accent)' : 'var(--text-muted)',
                                      fontWeight: isSelected ? 700 : 500,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    {reason}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Generative Explanation Box (Min 25 chars) */}
                          <div style={{ marginTop: '10px' }}>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                              Explain your mistake &amp; correct approach in your own words (min 25 characters):
                            </label>
                            <textarea
                              value={studentExplanations[qItem.globalIdx] || ''}
                              onChange={(e) => {
                                const val = e.target.value.slice(0, 350);
                                setStudentExplanations(prev => ({ ...prev, [qItem.globalIdx]: val }));
                              }}
                              placeholder="Where was the misunderstanding or calculation slip, and what is the correct concept? (min 25 characters)..."
                              rows={2}
                              style={{
                                width: '100%',
                                padding: '8px 10px',
                                fontSize: '12px',
                                borderRadius: 'var(--radius-sm)',
                                border: (studentExplanations[qItem.globalIdx] || '').trim().length >= 25 ? '1px solid var(--border-light)' : '1px solid var(--danger)',
                                background: 'var(--surface)',
                                color: 'var(--text)',
                                resize: 'vertical',
                                boxSizing: 'border-box'
                              }}
                            />
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', fontSize: '10px' }}>
                              <span style={{ color: (studentExplanations[qItem.globalIdx] || '').trim().length >= 25 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                                {(studentExplanations[qItem.globalIdx] || '').trim().length >= 25 ? '✓ Minimum length satisfied' : `Needs at least ${25 - (studentExplanations[qItem.globalIdx] || '').trim().length} more characters`}
                              </span>
                              <span style={{ color: 'var(--text-muted)' }}>{(studentExplanations[qItem.globalIdx] || '').length}/350</span>
                            </div>
                          </div>
                        </div>

                        {/* Confirmation Button */}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewedQuestions(prev => {
                                const next = new Set(prev);
                                if (next.has(qItem.globalIdx)) {
                                  next.delete(qItem.globalIdx);
                                } else {
                                  next.add(qItem.globalIdx);
                                }
                                return next;
                              });
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '6px 14px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              borderRadius: 'var(--radius-sm)',
                              border: isUnderstood ? '1px solid var(--success)' : '1px solid var(--border-light)',
                              background: isUnderstood ? 'var(--success-bg)' : 'var(--surface)',
                              color: isUnderstood ? 'var(--success)' : 'var(--text-muted)',
                              cursor: 'pointer'
                            }}
                          >
                            <span>{isUnderstood ? '✓ Understood & Resolved' : 'Mark as Understood'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer & Submit Action */}
        {!loading && !error && totalToReview > 0 && (
          <div style={{ padding: '12px 18px', borderTop: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '8px', background: 'var(--surface-2)', flexShrink: 0 }}>
            <div style={{
              padding: '8px 12px',
              fontSize: '12px',
              textAlign: 'center',
              borderRadius: 'var(--radius-sm)',
              background: isAllReviewed ? 'var(--success-bg)' : 'var(--warning-bg)',
              color: isAllReviewed ? 'var(--success)' : 'var(--warning)',
              border: isAllReviewed ? '1px solid var(--success-border)' : '1px solid var(--warning-border)',
              fontWeight: 'bold'
            }}>
              {isAllReviewed
                ? '✅ Excellent! All questions reviewed. Click below to submit & unlock your exams.'
                : `Reviewed: ${reviewedCount} / ${totalToReview} questions. Select a reason and click "I Understand" for each question above.`
              }
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                className="btn btn-secondary"
                onClick={onClose}
                disabled={submitting}
                style={{ padding: '8px 16px', fontSize: '12px' }}
              >
                Close
              </button>
              <button
                className="btn btn-primary"
                disabled={!isAllReviewed || submitting}
                onClick={handleSubmitReflection}
                style={{
                  padding: '8px 20px',
                  fontSize: '12px',
                  fontWeight: 700,
                  background: isAllReviewed ? 'var(--success)' : 'var(--surface-3)',
                  color: 'var(--text-white)',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: isAllReviewed ? 'pointer' : 'not-allowed'
                }}
              >
                {submitting ? 'Submitting...' : '🚀 Submit Reflection & Unlock Exams'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
