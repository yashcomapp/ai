import { NextRequest, NextResponse } from 'next/server';
import { verifyRole, verifyAnyRole } from '@/lib/auth';
import { getDateKeyIST, getISTTimeComponents } from '@/lib/dateUtils';
import { ReportService } from '@/services/report.service';
import { QuotientService } from '@/services/quotient.service';
import { getFromCache, setInCache, invalidateCache } from '@/lib/firebase/cache';
import { ReportCacheManager } from '@/lib/reportCache';
import { InterventionService } from '@/services/intervention.service';

export const dynamic = 'force-dynamic';

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate'
};

const USAGE_CACHE_TTL_MS = 30000; // 30s for real-time presence & online status
const STANDARD_REPORT_TTL_MS = 60000; // 60s for daily practice, login register, parent pending, truth test
const LQ_REPORT_TTL_MS = 1800000; // 30 minutes for bulk learning quotient report (with on-demand refresh)


// ── 0. Intervention Queue Handler ─────────────────────────────────────
async function handleInterventions(req: NextRequest) {
  const adminUser = await verifyRole(req, 'admin');
  if (!adminUser) {
    return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const refresh = searchParams.get('refresh') === 'true';

  const report = await InterventionService.getInterventionQueue(refresh);
  return NextResponse.json(report, { headers: NO_CACHE_HEADERS });
}

// ── 1. Daily Practice Report Handler ──────────────────────────────────
async function handleDailyPractice(req: NextRequest) {
  const adminUser = await verifyRole(req, 'admin');
  if (!adminUser) {
    return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const dateParam = searchParams.get('date');
  const startDateParam = searchParams.get('startDate');
  const endDateParam = searchParams.get('endDate');
  const slotParam = searchParams.get('slot');
  const refresh = searchParams.get('refresh') === 'true';

  const { hours } = getISTTimeComponents();
  const defaultSlot: '8am' | '11pm' = hours < 16 ? '8am' : '11pm';
  const slot: '8am' | '11pm' | 'live' =
    slotParam === '8am' || slotParam === '11pm' || slotParam === 'live'
      ? slotParam
      : defaultSlot;

  let startDate = startDateParam || '';
  let endDate = endDateParam || '';

  if (!startDate && !endDate) {
    startDate = dateParam || getDateKeyIST();
    endDate = startDate;
  } else if (startDate && !endDate) {
    endDate = startDate;
  } else if (!startDate && endDate) {
    startDate = endDate;
  }

  const earliestExamDate = await ReportService.getEarliestExamDate();
  if (startDate && startDate < earliestExamDate) {
    startDate = earliestExamDate;
  }

  const resolvedStart = startDate || getDateKeyIST();
  const resolvedEnd = endDate || resolvedStart;
  const cacheKey = resolvedStart === resolvedEnd
    ? `daily_practice_wa_${resolvedStart}_${slot}`
    : `daily_practice_wa_${resolvedStart}_${resolvedEnd}_${slot}`;

  if (!refresh && slot !== 'live') {
    const cached = await ReportCacheManager.getReport<any>(cacheKey);
    if (cached) {
      return NextResponse.json(cached, { headers: NO_CACHE_HEADERS });
    }
  }

  const report = await ReportService.getDailyPracticeReport({
    startDate: resolvedStart,
    endDate: resolvedEnd,
    forceRefresh: refresh,
    slot
  });
  return NextResponse.json(report, { headers: NO_CACHE_HEADERS });
}

// ── 1b. Daily Practice Student Details Handler ────────────────────────
async function handleDailyPracticeDetails(req: NextRequest) {
  const adminUser = await verifyRole(req, 'admin');
  if (!adminUser) {
    return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const studentCode = (searchParams.get('studentCode') || '').trim();
  const dateParam = searchParams.get('date') || '';
  const startDateParam = searchParams.get('startDate') || '';
  const endDateParam = searchParams.get('endDate') || '';

  if (!studentCode) {
    return NextResponse.json({ message: 'Missing required parameter: studentCode.' }, { status: 400 });
  }

  const startDate = startDateParam || dateParam || getDateKeyIST();
  const endDate = endDateParam || startDate;

  const details = await ReportService.getDailyPracticeStudentDetails(studentCode, startDate, endDate);
  return NextResponse.json(details, { headers: NO_CACHE_HEADERS });
}

// ── 2. Learning Quotient Report Handler (GET & POST) ──────────────────
async function handleLearningQuotientGet(req: NextRequest) {
  const adminUser = await verifyRole(req, 'admin');
  if (!adminUser) {
    return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const studentCode = searchParams.get('studentCode') || '';
  const duration = searchParams.get('duration') || 'monthly';

  if (studentCode) {
    const cacheKey = `admin_report_lq_v2_single_${studentCode}_${duration}`;
    const cached = getFromCache<any>(cacheKey);
    if (cached) {
      return NextResponse.json(cached, { headers: NO_CACHE_HEADERS });
    }

    const report = await ReportService.getSingleLearningQuotientReport(studentCode, duration);
    setInCache(cacheKey, report, LQ_REPORT_TTL_MS);
    return NextResponse.json(report, { headers: NO_CACHE_HEADERS });
  }

  const bulkCacheKey = `admin_report_lq_v2_bulk_${duration}`;
  const cachedBulk = getFromCache<any>(bulkCacheKey);
  if (cachedBulk) {
    return NextResponse.json(cachedBulk, { headers: NO_CACHE_HEADERS });
  }

  const report = await ReportService.getBulkLearningQuotientReport(duration);
  setInCache(bulkCacheKey, report, LQ_REPORT_TTL_MS);
  return NextResponse.json(report, { headers: NO_CACHE_HEADERS });
}

async function handleLearningQuotientPost(req: NextRequest) {
  const adminUser = await verifyRole(req, 'admin');
  if (!adminUser) {
    return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
  }

  const body = await req.json();
  const { action } = body;
  const actorEmail = adminUser.userData?.email || adminUser.decodedToken?.email || 'admin';

  const invalidateAllLQCaches = async () => {
    invalidateCache('admin_report_lq_');
    await ReportCacheManager.invalidatePattern('lq');
    await ReportCacheManager.invalidatePattern('quotient');
    await ReportCacheManager.invalidatePattern('single-lq-');
    await ReportCacheManager.invalidatePattern('bulk-');
  };

  if (action === 'refresh') {
    await invalidateAllLQCaches();
    return NextResponse.json({ success: true, message: 'Learning quotient report caches refreshed.' }, { headers: NO_CACHE_HEADERS });
  }

  return NextResponse.json({
    message: `Unknown or invalid action: '${action}'. Valid actions: refresh.`
  }, { status: 400, headers: NO_CACHE_HEADERS });
}

// ── 3. Login Register Report Handler ──────────────────────────────────
async function handleLoginRegister(req: NextRequest) {
  const adminUser = await verifyRole(req, 'admin');
  if (!adminUser) {
    return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
  }

  const url = new URL(req.url);
  const dateParam = url.searchParams.get('date');
  const targetDateStr = dateParam || getDateKeyIST();

  const cacheKey = `admin_report_login_register_${targetDateStr}`;
  const cached = getFromCache<any>(cacheKey);
  if (cached) {
    return NextResponse.json(cached, { headers: NO_CACHE_HEADERS });
  }

  const report = await ReportService.getLoginRegisterReport(targetDateStr);
  setInCache(cacheKey, report, STANDARD_REPORT_TTL_MS);
  return NextResponse.json(report, { headers: NO_CACHE_HEADERS });
}

// ── 5. Truth Test Report Handler ──────────────────────────────────────
async function handleTruthTest(req: NextRequest) {
  const adminUser = await verifyRole(req, 'admin');
  if (!adminUser) {
    return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const examId = searchParams.get('examId') || '';

  if (!examId) {
    return NextResponse.json({ message: 'Missing parameters (examId).' }, { status: 400 });
  }

  const cacheKey = `admin_report_truth_test_${examId}`;
  const cached = getFromCache<any>(cacheKey);
  if (cached) {
    return NextResponse.json(cached, { headers: NO_CACHE_HEADERS });
  }

  const report = await ReportService.getTruthTestReport(examId);
  setInCache(cacheKey, report, STANDARD_REPORT_TTL_MS);
  return NextResponse.json(report, { headers: NO_CACHE_HEADERS });
}

// ── 6. Usage Report Handler ───────────────────────────────────────────
async function handleUsage(req: NextRequest) {
  const adminUser = await verifyRole(req, 'admin');
  if (!adminUser) {
    return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
  }

  const cacheKey = 'admin_report_usage';
  const cached = getFromCache<any>(cacheKey);
  if (cached) {
    return NextResponse.json(cached, { headers: NO_CACHE_HEADERS });
  }

  const report = await ReportService.getUsageReport();
  setInCache(cacheKey, report, USAGE_CACHE_TTL_MS);
  return NextResponse.json(report, { headers: NO_CACHE_HEADERS });
}

// ── 7. Test Coverage Reset Handler (POST) ─────────────────────────────
async function handleTestCoverageReset(req: NextRequest) {
  const authResult = await verifyAnyRole(req, ['admin']);
  if (!authResult) {
    return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
  }

  const body = await req.json();
  const { subjectId, topicCode, examId } = body;

  if (!subjectId) {
    return NextResponse.json({ error: 'Missing subjectId.' }, { status: 400 });
  }

  const result = await ReportService.resetTestCoverage(subjectId, topicCode, examId);
  invalidateCache('admin_report_');
  return NextResponse.json(result);
}

// ── Main Catch-All Route Dispatcher ──────────────────────────────────
export async function GET(req: NextRequest, { params }: { params: { slug: string[] } | Promise<{ slug: string[] }> }) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const subroute = (resolvedParams.slug || []).join('/');

    switch (subroute) {
      case 'interventions':
        return await handleInterventions(req);
      case 'daily-practice':
        return await handleDailyPractice(req);
      case 'daily-practice-details':
        return await handleDailyPracticeDetails(req);
      case 'learning-quotient':
        return await handleLearningQuotientGet(req);
      case 'login-register':
        return await handleLoginRegister(req);
      case 'truth-test':
        return await handleTruthTest(req);
      case 'usage':
        return await handleUsage(req);
      default:
        return NextResponse.json({ message: `Unknown report route: ${subroute}` }, { status: 404 });
    }
  } catch (error: any) {
    console.error('API Admin Reports Dispatcher GET Error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: { slug: string[] } | Promise<{ slug: string[] }> }) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const subroute = (resolvedParams.slug || []).join('/');

    switch (subroute) {
      case 'learning-quotient':
        return await handleLearningQuotientPost(req);
      case 'test-coverage/reset':
        return await handleTestCoverageReset(req);
      default:
        return NextResponse.json({ message: `Unknown report route: ${subroute}` }, { status: 404 });
    }
  } catch (error: any) {
    console.error('API Admin Reports Dispatcher POST Error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
