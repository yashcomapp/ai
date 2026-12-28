'use client';

import React, { useEffect, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { getStudentMode } from '@/types/user.types';
import { PageHeaderBar } from '@/components/common/PageShell';
import ExamRegisterView from '@/components/ExamRegisterView';

function ExamRegisterContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const studentCodeParam = searchParams.get('studentCode');

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/register');
      return;
    }
    if (user.role === 'student' && getStudentMode(user) !== 'limited') {
      router.replace('/student/results');
    }
  }, [user, authLoading, router]);

  if (authLoading || !user || (user.role === 'student' && getStudentMode(user) !== 'limited')) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--bg)', color: 'var(--text-muted)' }}>
        <span>Redirecting...</span>
      </div>
    );
  }

  if (user?.role === 'student' && getStudentMode(user) === 'limited') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', padding: '24px', textAlign: 'center', background: 'var(--bg)' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--text-white)', marginBottom: '8px' }}>Access Restricted</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
          Exam register is restricted for Limited Mode student accounts.
        </p>
      </div>
    );
  }

  const backHref = user.role === 'parent' ? '/parent/review' : user.role === 'admin' ? '/admin' : '/student/results';
  const roleForHeader = user.role === 'parent' ? 'parent' : user.role === 'admin' ? 'admin' : 'student';

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <PageHeaderBar role={roleForHeader} backHref={backHref} maxWidth="960px" />
      <main style={{ flex: 1 }}>
        <ExamRegisterView studentCodeParam={studentCodeParam} title="Exam Register" />
      </main>
    </div>
  );
}

export default function ExamRegisterPage() {
  return (
    <Suspense fallback={<div style={{ padding: '40px 12px', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg)', minHeight: '100vh' }}>Loading exam register...</div>}>
      <ExamRegisterContent />
    </Suspense>
  );
}
