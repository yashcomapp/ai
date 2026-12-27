'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { getStudentMode } from '@/types/user.types';
import ExamRegisterView from '@/components/ExamRegisterView';

export default function StudentResultsPage() {
  const { user } = useAuth();
  const router = useRouter();

  // Redirect Mode 3 / Limited students away from performance results
  useEffect(() => {
    if (getStudentMode(user) === 'limited') {
      router.replace('/student');
    }
  }, [user, router]);

  return (
    <ExamRegisterView
      title="Results"
      maxWidth="1000px"
      padding="10px 12px 30px"
    />
  );
}
