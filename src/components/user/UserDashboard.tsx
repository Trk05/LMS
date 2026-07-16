import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabaseClient';
import { Course, QuizAttempt } from '../../lib/types';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Clock, Target, Trophy, PlayCircle, CheckCircle2, BarChart3, Lock, Calendar } from 'lucide-react';

export default function UserDashboard() {
    const { user, profile } = useAuth();
    const navigate = useNavigate();
    const [courses, setCourses] = useState<(Course & { attempts: QuizAttempt[], has_access: boolean, request_status?: string })[]>([]);
    const [loading, setLoading] = useState(true);
    const [requestingId, setRequestingId] = useState<string | null>(null);

    useEffect(() => {
        fetchAssignedCourses();
    }, [user]);

    const fetchAssignedCourses = async () => {
        if (!user) return;

        // Get all active courses
        const { data: coursesData, error: coursesError } = await supabase
            .from('courses')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false });

        if (coursesError) {
            console.error('Error fetching courses:', coursesError);
            setLoading(false);
            return;
        }

        // Get course access for this user
        const { data: accessData, error: accessError } = await supabase
            .from('course_access')
            .select('course_id')
            .eq('user_id', user.id);

        if (accessError) {
            console.error('Error fetching course access:', accessError);
        }

        const accessibleCourseIds = new Set((accessData || []).map((a) => a.course_id));

        // Get course requests for this user
        const { data: requestsData, error: requestsError } = await supabase
            .from('course_requests')
            .select('course_id, status')
            .eq('user_id', user.id)
            .order('created_at', { ascending: true });

        if (requestsError) {
            console.error('Error fetching course requests:', requestsError);
        }

        const requestsMap = new Map((requestsData || []).map((r) => [r.course_id, r.status]));

        // Get all attempts for this user
        const { data: attemptsData } = await supabase
            .from('quiz_attempts')
            .select('*')
            .eq('user_id', user.id)
            .order('completed_at', { ascending: false });

        const coursesWithExtraData = (coursesData || []).map((course) => ({
            ...course,
            attempts: (attemptsData || []).filter((a) => a.course_id === course.id),
            has_access: profile?.role === 'admin' || accessibleCourseIds.has(course.id),
            request_status: requestsMap.get(course.id),
        }));

        setCourses(coursesWithExtraData);
        setLoading(false);
    };

    const handleRequestAccess = async (courseId: string) => {
        if (!user) return;
        setRequestingId(courseId);

        const { error } = await supabase
            .from('course_requests')
            .insert({
                user_id: user.id,
                course_id: courseId,
                status: 'pending'
            });

        if (error) {
            console.error('Error requesting access:', error);
            // Ignore error for now, might be duplicate or RLS, but fetch again anyway
        }

        await fetchAssignedCourses();
        setRequestingId(null);
    };

    const getBestScore = (attempts: QuizAttempt[]) => {
        if (attempts.length === 0) return null;
        return Math.max(...attempts.map((a) => Math.round((a.score / a.total_questions) * 100)));
    };

    const hasPassed = (attempts: QuizAttempt[]) => {
        return attempts.some((a) => a.passed);
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {/* Welcome Header */}
            <div className="bg-gradient-to-r from-violet-600/20 to-purple-600/20 border border-purple-500/20 rounded-2xl p-6">
                <h1 className="text-2xl font-bold text-white mb-1">
                    Welcome back, {profile?.full_name || 'Student'}! 👋
                </h1>
                <p className="text-purple-200/70">Here are your assigned courses. Good luck with your learning!</p>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white/5 border border-white/10 rounded-xl p-5 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                        <BookOpen className="w-6 h-6 text-blue-400" />
                    </div>
                    <div>
                        <p className="text-2xl font-bold text-white">{courses.length}</p>
                        <p className="text-sm text-purple-200/50">Assigned Courses</p>
                    </div>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-xl p-5 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                        <CheckCircle2 className="w-6 h-6 text-green-400" />
                    </div>
                    <div>
                        <p className="text-2xl font-bold text-white">
                            {courses.filter((c) => hasPassed(c.attempts)).length}
                        </p>
                        <p className="text-sm text-purple-200/50">Courses Passed</p>
                    </div>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-xl p-5 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center">
                        <BarChart3 className="w-6 h-6 text-amber-400" />
                    </div>
                    <div>
                        <p className="text-2xl font-bold text-white">
                            {courses.reduce((sum, c) => sum + c.attempts.length, 0)}
                        </p>
                        <p className="text-sm text-purple-200/50">Total Attempts</p>
                    </div>
                </div>
            </div>

            {/* Courses Grid */}
            {courses.length === 0 ? (
                <div className="text-center py-16 bg-white/5 border border-white/10 rounded-2xl">
                    <BookOpen className="w-16 h-16 text-purple-300/30 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-white mb-2">No Courses Assigned</h3>
                    <p className="text-purple-200/50">Your admin hasn't assigned any courses yet. Check back later!</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {courses.map((course) => {
                        const bestScore = getBestScore(course.attempts);
                        const passed = hasPassed(course.attempts);

                        return (
                            <div
                                key={course.id}
                                className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden hover:border-purple-500/30 transition-all group"
                            >
                                {/* Course Header */}
                                <div className="bg-gradient-to-r from-violet-600/30 to-purple-600/30 p-5 border-b border-white/10">
                                    <div className="flex items-start justify-between">
                                        <h3 className="text-lg font-semibold text-white group-hover:text-purple-200 transition-colors line-clamp-2">
                                            {course.title}
                                        </h3>
                                        {passed && (
                                            <span className="shrink-0 ml-2 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-green-500/20 text-green-400 text-xs font-medium">
                                                <Trophy className="w-3 h-3" />
                                                Passed
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Course Body */}
                                <div className="p-5 space-y-4">
                                    {course.description && (
                                        <p className="text-sm text-purple-200/60 line-clamp-2">{course.description}</p>
                                    )}

                                    <div className="flex items-center gap-4 text-sm">
                                        <div className="flex items-center gap-1.5 text-purple-200/50">
                                            <Clock className="w-4 h-4" />
                                            <span>{course.duration_minutes} min</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-purple-200/50">
                                            <Target className="w-4 h-4" />
                                            <span>{course.passing_score}% to pass</span>
                                        </div>
                                    </div>

                                    {/* Score Bar */}
                                    {bestScore !== null && (
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between text-sm">
                                                <span className="text-purple-200/50">Best Score</span>
                                                <span className={`font-semibold ${passed ? 'text-green-400' : 'text-amber-400'}`}>
                                                    {bestScore}%
                                                </span>
                                            </div>
                                            <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-500 ${passed ? 'bg-green-500' : 'bg-amber-500'
                                                        }`}
                                                    style={{ width: `${bestScore}%` }}
                                                />
                                            </div>
                                            <p className="text-xs text-purple-200/40">
                                                {course.attempts.length} attempt{course.attempts.length !== 1 ? 's' : ''}
                                            </p>
                                        </div>
                                    )}

                                    {course.has_access ? (
                                        (() => {
                                            const isFuture = course.start_time && new Date() < new Date(course.start_time);

                                            if (isFuture) {
                                                const startDate = new Date(course.start_time!).toLocaleString();
                                                return (
                                                    <button
                                                        disabled
                                                        className="w-full py-2.5 px-4 bg-white/5 border border-white/10 text-purple-200/50 cursor-not-allowed font-medium rounded-xl flex items-center justify-center gap-2 text-sm"
                                                    >
                                                        <Calendar className="w-4 h-4" />
                                                        Starts {startDate}
                                                    </button>
                                                );
                                            }

                                            return (
                                                <button
                                                    onClick={() => navigate(`/app/quiz/${course.id}`)}
                                                    className="w-full py-2.5 px-4 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-medium rounded-xl shadow-lg shadow-purple-500/20 hover:shadow-purple-500/40 transition-all duration-300 flex items-center justify-center gap-2 text-sm"
                                                >
                                                    <PlayCircle className="w-4 h-4" />
                                                    {course.attempts.length > 0 ? 'Retake Quiz' : 'Start Quiz'}
                                                </button>
                                            );
                                        })()
                                    ) : course.request_status === 'pending' ? (
                                        <button
                                            disabled
                                            className="w-full py-2.5 px-4 bg-amber-500/10 border border-amber-500/20 text-amber-400 cursor-not-allowed font-medium rounded-xl flex items-center justify-center gap-2 text-sm"
                                        >
                                            <Lock className="w-4 h-4" />
                                            Request Pending
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => handleRequestAccess(course.id)}
                                            disabled={requestingId === course.id}
                                            className="w-full py-2.5 px-4 bg-purple-500/10 border border-purple-500/20 text-purple-300 hover:bg-purple-500/20 hover:text-white font-medium rounded-xl flex items-center justify-center gap-2 text-sm transition-all"
                                        >
                                            {requestingId === course.id ? (
                                                <div className="w-4 h-4 border-2 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
                                            ) : (
                                                <Lock className="w-4 h-4" />
                                            )}
                                            {requestingId === course.id ? 'Requesting...' : 'Request Access'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
