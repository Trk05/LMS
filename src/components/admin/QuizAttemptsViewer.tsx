import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { Course, QuizAttempt, Profile } from '../../lib/types';
import * as XLSX from 'xlsx';
import { Download, ChevronDown, Search, ClipboardList, CheckCircle2, XCircle, Filter } from 'lucide-react';

interface AttemptWithDetails extends QuizAttempt {
    profile?: Profile;
    course?: Course;
}

export default function QuizAttemptsViewer() {
    const [attempts, setAttempts] = useState<AttemptWithDetails[]>([]);
    const [courses, setCourses] = useState<Course[]>([]);
    const [profiles, setProfiles] = useState<Record<string, Profile>>({});
    const [selectedCourseId, setSelectedCourseId] = useState<string>('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [filterPassed, setFilterPassed] = useState<string>('all');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        const [coursesRes, attemptsRes, profilesRes] = await Promise.all([
            supabase.from('courses').select('*').order('title'),
            supabase.from('quiz_attempts').select('*').order('completed_at', { ascending: false }),
            supabase.from('profiles').select('*'),
        ]);

        const coursesMap: Record<string, Course> = {};
        (coursesRes.data || []).forEach((c) => (coursesMap[c.id] = c));

        const profilesMap: Record<string, Profile> = {};
        (profilesRes.data || []).forEach((p) => (profilesMap[p.id] = p));

        const enrichedAttempts = (attemptsRes.data || []).map((a) => ({
            ...a,
            profile: profilesMap[a.user_id],
            course: coursesMap[a.course_id],
        }));

        setCourses(coursesRes.data || []);
        setProfiles(profilesMap);
        setAttempts(enrichedAttempts);
        setLoading(false);
    };

    const filteredAttempts = attempts.filter((a) => {
        if (selectedCourseId !== 'all' && a.course_id !== selectedCourseId) return false;
        if (filterPassed === 'passed' && !a.passed) return false;
        if (filterPassed === 'failed' && a.passed) return false;
        if (searchTerm) {
            const name = a.profile?.full_name?.toLowerCase() || '';
            const courseName = a.course?.title?.toLowerCase() || '';
            const search = searchTerm.toLowerCase();
            if (!name.includes(search) && !courseName.includes(search)) return false;
        }
        return true;
    });

    const exportToExcel = () => {
        const data = filteredAttempts.map((a) => ({
            'Student Name': a.profile?.full_name || 'Unknown',
            'Course': a.course?.title || 'Unknown',
            'Score': a.score,
            'Total Questions': a.total_questions,
            'Percentage': a.total_questions > 0 ? `${Math.round((a.score / a.total_questions) * 100)}%` : '0%',
            'Passed': a.passed ? 'Yes' : 'No',
            'Started At': a.started_at ? new Date(a.started_at).toLocaleString() : '',
            'Completed At': a.completed_at ? new Date(a.completed_at).toLocaleString() : 'In Progress',
        }));

        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Quiz Attempts');

        // Auto-fit columns
        const colWidths = Object.keys(data[0] || {}).map((key) => ({
            wch: Math.max(key.length, ...data.map((row) => String(row[key as keyof typeof row]).length)) + 2,
        }));
        ws['!cols'] = colWidths;

        XLSX.writeFile(wb, `quiz_attempts_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">Quiz Attempts</h1>
                    <p className="text-purple-200/60">View all quiz attempts and export to Excel</p>
                </div>
                <button
                    onClick={exportToExcel}
                    disabled={filteredAttempts.length === 0}
                    className="px-4 py-2.5 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-medium hover:from-green-500 hover:to-emerald-500 transition-all flex items-center gap-2 shadow-lg shadow-green-500/20 disabled:opacity-50"
                >
                    <Download className="w-5 h-5" />
                    Export Excel
                </button>
            </div>

            {/* Filters */}
            <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1 md:max-w-xs">
                    <select
                        value={selectedCourseId}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent appearance-none cursor-pointer"
                    >
                        <option value="all" className="bg-slate-900">All Courses</option>
                        {courses.map((course) => (
                            <option key={course.id} value={course.id} className="bg-slate-900">
                                {course.title}
                            </option>
                        ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300/50 pointer-events-none" />
                </div>

                <div className="relative flex-1 md:max-w-xs">
                    <select
                        value={filterPassed}
                        onChange={(e) => setFilterPassed(e.target.value)}
                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent appearance-none cursor-pointer"
                    >
                        <option value="all" className="bg-slate-900">All Results</option>
                        <option value="passed" className="bg-slate-900">Passed Only</option>
                        <option value="failed" className="bg-slate-900">Failed Only</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300/50 pointer-events-none" />
                </div>

                <div className="relative flex-1 md:max-w-xs">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300/50" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-purple-300/30 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        placeholder="Search by name or course..."
                    />
                </div>
            </div>

            {/* Results count */}
            <p className="text-sm text-purple-200/40">{filteredAttempts.length} results found</p>

            {/* Attempts Table */}
            {filteredAttempts.length === 0 ? (
                <div className="text-center py-16 bg-white/5 border border-white/10 rounded-2xl">
                    <ClipboardList className="w-16 h-16 text-purple-300/30 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-white mb-2">No Attempts Found</h3>
                    <p className="text-purple-200/50">No quiz attempts match your filters</p>
                </div>
            ) : (
                <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-white/10">
                                    <th className="text-left text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-6 py-4">
                                        Student
                                    </th>
                                    <th className="text-left text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-4 py-4">
                                        Course
                                    </th>
                                    <th className="text-center text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-4 py-4">
                                        Score
                                    </th>
                                    <th className="text-center text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-4 py-4">
                                        Result
                                    </th>
                                    <th className="text-left text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-4 py-4">
                                        Date
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filteredAttempts.map((attempt) => {
                                    const percentage = attempt.total_questions > 0
                                        ? Math.round((attempt.score / attempt.total_questions) * 100)
                                        : 0;

                                    return (
                                        <tr key={attempt.id} className="hover:bg-white/5 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold">
                                                        {attempt.profile?.full_name?.charAt(0)?.toUpperCase() || '?'}
                                                    </div>
                                                    <span className="text-white text-sm font-medium">
                                                        {attempt.profile?.full_name || 'Unknown'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 text-purple-200/60 text-sm">
                                                {attempt.course?.title || 'Unknown'}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <span className="text-white font-semibold text-sm">
                                                    {attempt.score}/{attempt.total_questions}
                                                </span>
                                                <span className="text-purple-200/40 text-xs ml-1">({percentage}%)</span>
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                {attempt.passed ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-green-500/20 text-green-400 text-xs font-medium">
                                                        <CheckCircle2 className="w-3 h-3" />
                                                        Passed
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/20 text-red-400 text-xs font-medium">
                                                        <XCircle className="w-3 h-3" />
                                                        Failed
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-purple-200/50 text-sm">
                                                {attempt.completed_at
                                                    ? new Date(attempt.completed_at).toLocaleDateString('en-US', {
                                                        month: 'short',
                                                        day: 'numeric',
                                                        year: 'numeric',
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })
                                                    : 'In Progress'}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
