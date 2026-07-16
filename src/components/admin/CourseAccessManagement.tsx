import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { Course, Profile } from '../../lib/types';
import { UserPlus, UserMinus, ChevronDown, Users, Search, Check, X } from 'lucide-react';

interface UserWithAccess extends Profile {
    hasAccess: boolean;
    requestId?: string;
    requestStatus?: string;
}

export default function CourseAccessManagement() {
    const { user } = useAuth();
    const [courses, setCourses] = useState<Course[]>([]);
    const [selectedCourseId, setSelectedCourseId] = useState<string>('');
    const [users, setUsers] = useState<UserWithAccess[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchCourses();
    }, []);

    useEffect(() => {
        if (selectedCourseId) fetchUsersWithAccess();
    }, [selectedCourseId]);

    const fetchCourses = async () => {
        const { data } = await supabase.from('courses').select('*').order('title');
        if (data) {
            setCourses(data);
            if (data.length > 0) setSelectedCourseId(data[0].id);
        }
        setLoading(false);
    };

    const fetchUsersWithAccess = async () => {
        // Get all non-admin users
        const { data: allUsers } = await supabase
            .from('profiles')
            .select('*')
            .eq('role', 'user')
            .order('full_name');

        // Get access for selected course
        const { data: accessData } = await supabase
            .from('course_access')
            .select('user_id')
            .eq('course_id', selectedCourseId);

        // Get requests for selected course
        const { data: requestsData } = await supabase
            .from('course_requests')
            .select('*')
            .eq('course_id', selectedCourseId)
            .eq('status', 'pending')
            .order('created_at', { ascending: true });

        const accessUserIds = new Set((accessData || []).map((a) => a.user_id));
        const requestsMap = new Map((requestsData || []).map((r) => [r.user_id, r]));

        const safeUsers = (allUsers || []).filter((u: any) => !u.is_deleted);

        setUsers(
            safeUsers.map((u) => {
                const req = requestsMap.get(u.id);
                return {
                    ...u,
                    hasAccess: accessUserIds.has(u.id),
                    requestId: req?.id,
                    requestStatus: req?.status,
                };
            })
        );
    };

    const grantAccess = async (userId: string, requestId?: string) => {
        const { error } = await supabase.from('course_access').insert({
            user_id: userId,
            course_id: selectedCourseId,
            granted_by: user?.id,
        });

        if (!error && requestId) {
            await supabase
                .from('course_requests')
                .update({ status: 'approved' })
                .eq('id', requestId);
        }

        if (!error) fetchUsersWithAccess();
    };

    const rejectRequest = async (requestId: string) => {
        const { error } = await supabase
            .from('course_requests')
            .update({ status: 'rejected' })
            .eq('id', requestId);

        if (!error) fetchUsersWithAccess();
    };

    const revokeAccess = async (userId: string) => {
        const { error } = await supabase
            .from('course_access')
            .delete()
            .eq('user_id', userId)
            .eq('course_id', selectedCourseId);
        if (!error) fetchUsersWithAccess();
    };

    const filteredUsers = users.filter(
        (u) =>
            u.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            u.id.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const usersWithAccess = filteredUsers.filter((u) => u.hasAccess);
    const usersWithPendingRequests = filteredUsers.filter((u) => !u.hasAccess && u.requestStatus === 'pending');
    const usersWithoutAccess = filteredUsers.filter((u) => !u.hasAccess && u.requestStatus !== 'pending');

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-white">Course Access Management</h1>
                <p className="text-purple-200/60">Assign or revoke course access for users</p>
            </div>

            {/* Course Selector & Search */}
            <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1 md:max-w-xs">
                    <select
                        value={selectedCourseId}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent appearance-none cursor-pointer"
                    >
                        {courses.map((course) => (
                            <option key={course.id} value={course.id} className="bg-slate-900">
                                {course.title}
                            </option>
                        ))}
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
                        placeholder="Search users..."
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Pending Requests */}
                <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-amber-500/10 flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-amber-400 flex items-center gap-2">
                            <Users className="w-5 h-5 text-amber-400" />
                            Pending Requests ({usersWithPendingRequests.length})
                        </h2>
                    </div>
                    <div className="max-h-96 overflow-y-auto w-full">
                        {usersWithPendingRequests.length === 0 ? (
                            <div className="p-6 text-center text-amber-200/40 text-sm">No pending requests</div>
                        ) : (
                            <div className="divide-y divide-amber-500/10 w-full flex flex-col">
                                {usersWithPendingRequests.map((u) => (
                                    <div key={u.id} className="flex items-center justify-between px-6 py-3 hover:bg-amber-500/5 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <div className="shrink-0 w-9 h-9 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-300 text-sm font-bold">
                                                {u.full_name?.charAt(0)?.toUpperCase() || '?'}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-amber-200 truncate pr-2" title={u.full_name || 'Unnamed'}>{u.full_name || 'Unnamed'}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                onClick={() => grantAccess(u.id, u.requestId)}
                                                className="p-1.5 text-green-400/50 hover:text-green-400 hover:bg-green-500/10 rounded-lg transition-all"
                                                title="Approve request"
                                            >
                                                <Check className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => u.requestId && rejectRequest(u.requestId)}
                                                className="p-1.5 text-red-400/50 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                                                title="Reject request"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Users WITH access */}
                <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                            <Users className="w-5 h-5 text-green-400" />
                            Have Access ({usersWithAccess.length})
                        </h2>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                        {usersWithAccess.length === 0 ? (
                            <div className="p-6 text-center text-purple-200/40 text-sm">No users have access yet</div>
                        ) : (
                            <div className="divide-y divide-white/5">
                                {usersWithAccess.map((u) => (
                                    <div key={u.id} className="flex items-center justify-between px-6 py-3 hover:bg-white/5 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center text-white text-sm font-bold">
                                                {u.full_name?.charAt(0)?.toUpperCase() || '?'}
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-white">{u.full_name || 'Unnamed'}</p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => revokeAccess(u.id)}
                                            className="p-2 text-red-400/50 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                                            title="Revoke access"
                                        >
                                            <UserMinus className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Users WITHOUT access */}
                <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-white/10">
                        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                            <Users className="w-5 h-5 text-purple-300/50" />
                            No Access ({usersWithoutAccess.length})
                        </h2>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                        {usersWithoutAccess.length === 0 ? (
                            <div className="p-6 text-center text-purple-200/40 text-sm">All users have access</div>
                        ) : (
                            <div className="divide-y divide-white/5">
                                {usersWithoutAccess.map((u) => (
                                    <div key={u.id} className="flex items-center justify-between px-6 py-3 hover:bg-white/5 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-purple-200/50 text-sm font-bold">
                                                {u.full_name?.charAt(0)?.toUpperCase() || '?'}
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-white">{u.full_name || 'Unnamed'}</p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => grantAccess(u.id)}
                                            className="p-2 text-green-400/50 hover:text-green-400 hover:bg-green-500/10 rounded-lg transition-all"
                                            title="Grant access"
                                        >
                                            <UserPlus className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
