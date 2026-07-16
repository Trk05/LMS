import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { Profile } from '../../lib/types';
import { UserX, UserCheck, Shield, ShieldOff, Trash2, Search, Users } from 'lucide-react';

export default function UserManagement() {
    const [users, setUsers] = useState<Profile[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [savingId, setSavingId] = useState<string | null>(null);

    useEffect(() => {
        fetchUsers();
    }, []);

    const fetchUsers = async () => {
        setLoading(true);
        const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
        if (!error && data) {
            // Hide hard-deleted users if column exists
            setUsers(data.filter((u: Profile) => !u.is_deleted));
        }
        setLoading(false);
    };

    const updateUser = async (id: string, patch: Partial<Profile>) => {
        setSavingId(id);
        const { error } = await supabase
            .from('profiles')
            .update({ ...patch, updated_at: new Date().toISOString() })
            .eq('id', id);
        setSavingId(null);
        if (!error) fetchUsers();
    };

    const toggleBlock = (user: Profile) => {
        updateUser(user.id, { is_blocked: !user.is_blocked });
    };

    const toggleAdmin = (user: Profile) => {
        updateUser(user.id, { role: user.role === 'admin' ? 'user' : 'admin' });
    };

    const softDelete = (user: Profile) => {
        if (!window.confirm('Delete this account? The user will be blocked and removed from the list.')) return;
        updateUser(user.id, { is_deleted: true, is_blocked: true });
    };

    const filtered = users.filter((u) => {
        const term = search.toLowerCase();
        return (
            u.full_name.toLowerCase().includes(term) ||
            u.id.toLowerCase().includes(term) ||
            u.role.toLowerCase().includes(term)
        );
    });

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-white">User Management</h1>
                    <p className="text-purple-200/60">
                        Block or delete users and promote/demote admins.
                    </p>
                </div>
                <div className="relative w-full md:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300/50" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-purple-300/30 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        placeholder="Search by name, id, role..."
                    />
                </div>
            </div>

            {filtered.length === 0 ? (
                <div className="text-center py-16 bg-white/5 border border-white/10 rounded-2xl">
                    <Users className="w-16 h-16 text-purple-300/30 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-white mb-2">No Users Found</h3>
                    <p className="text-purple-200/50">Try adjusting your search.</p>
                </div>
            ) : (
                <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-white/10">
                                    <th className="text-left text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-6 py-3">
                                        User
                                    </th>
                                    <th className="text-left text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-4 py-3">
                                        Role
                                    </th>
                                    <th className="text-center text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-4 py-3">
                                        Status
                                    </th>
                                    <th className="text-right text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-6 py-3">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filtered.map((u) => {
                                    const isBlocked = !!u.is_blocked;
                                    const isAdmin = u.role === 'admin';
                                    return (
                                        <tr key={u.id} className="hover:bg-white/5 transition-colors">
                                            <td className="px-6 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold ${isAdmin ? 'bg-amber-500/40 text-white' : 'bg-white/10 text-purple-200/70'}`}>
                                                        {u.full_name?.charAt(0)?.toUpperCase() || '?'}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-medium text-white">
                                                            {u.full_name || 'Unnamed'}
                                                        </p>
                                                        <p className="text-xs text-purple-200/40">{u.id}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-purple-200/80">
                                                {isAdmin ? 'Admin' : 'User'}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span
                                                    className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${isBlocked
                                                            ? 'bg-red-500/20 text-red-300'
                                                            : 'bg-green-500/20 text-green-300'
                                                        }`}
                                                >
                                                    {isBlocked ? 'Blocked' : 'Active'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-3">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => toggleAdmin(u)}
                                                        disabled={savingId === u.id}
                                                        className={`p-2 rounded-lg text-xs flex items-center gap-1 transition-all ${isAdmin
                                                                ? 'text-amber-300/70 hover:text-amber-300 hover:bg-amber-500/10'
                                                                : 'text-purple-200/60 hover:text-purple-100 hover:bg-purple-500/10'
                                                            }`}
                                                        title={isAdmin ? 'Demote to user' : 'Promote to admin'}
                                                    >
                                                        {isAdmin ? (
                                                            <>
                                                                <ShieldOff className="w-4 h-4" />
                                                                <span className="hidden md:inline">Demote</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Shield className="w-4 h-4" />
                                                                <span className="hidden md:inline">Make admin</span>
                                                            </>
                                                        )}
                                                    </button>

                                                    <button
                                                        onClick={() => toggleBlock(u)}
                                                        disabled={savingId === u.id}
                                                        className={`p-2 rounded-lg text-xs flex items-center gap-1 transition-all ${isBlocked
                                                                ? 'text-green-300/70 hover:text-green-300 hover:bg-green-500/10'
                                                                : 'text-red-300/70 hover:text-red-300 hover:bg-red-500/10'
                                                            }`}
                                                        title={isBlocked ? 'Unblock user' : 'Block user'}
                                                    >
                                                        {isBlocked ? (
                                                            <>
                                                                <UserCheck className="w-4 h-4" />
                                                                <span className="hidden md:inline">Unblock</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <UserX className="w-4 h-4" />
                                                                <span className="hidden md:inline">Block</span>
                                                            </>
                                                        )}
                                                    </button>

                                                    <button
                                                        onClick={() => softDelete(u)}
                                                        disabled={savingId === u.id}
                                                        className="p-2 rounded-lg text-xs flex items-center gap-1 text-red-400/70 hover:text-red-300 hover:bg-red-500/10 transition-all"
                                                        title="Delete account (soft delete)"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                        <span className="hidden md:inline">Delete</span>
                                                    </button>
                                                </div>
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

