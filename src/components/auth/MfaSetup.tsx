import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabaseClient';
import { ShieldCheck, Smartphone, Copy, Check, AlertCircle } from 'lucide-react';

export default function MfaSetup() {
    const navigate = useNavigate();
    const [qrCode, setQrCode] = useState('');
    const [secret, setSecret] = useState('');
    const [factorId, setFactorId] = useState('');
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [verifying, setVerifying] = useState(false);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const [loading, setLoading] = useState(true);
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => {
        enrollMfa();
    }, []);

    const enrollMfa = async () => {
        setLoading(true);
        setError('');

        try {
            // Check if already enrolled with a verified factor
            const { data: factors } = await supabase.auth.mfa.listFactors();
            const verifiedTotp = factors?.totp?.find(f => f.status === 'verified');
            if (verifiedTotp) {
                navigate('/app/dashboard', { replace: true });
                return;
            }

            // Unenroll ALL existing TOTP factors (unverified ones blocking re-enrollment)
            const allTotp = factors?.totp || [];
            for (const f of allTotp) {
                try {
                    await supabase.auth.mfa.unenroll({ factorId: f.id });
                } catch {
                    // Ignore unenroll errors
                }
            }

            // Small delay to let unenroll complete
            await new Promise(resolve => setTimeout(resolve, 500));

            // Enroll new TOTP factor with unique name
            const { data, error } = await supabase.auth.mfa.enroll({
                factorType: 'totp',
                friendlyName: `quiz-auth-${Date.now()}`,
            });

            if (error) {
                setError(error.message);
                setLoading(false);
                return;
            }

            setFactorId(data.id);
            setQrCode(data.totp.qr_code);
            setSecret(data.totp.secret);
        } catch (err: any) {
            setError(err?.message || 'Failed to set up MFA');
        }
        setLoading(false);
    };

    const handleOtpChange = (index: number, value: string) => {
        if (!/^\d*$/.test(value)) return;
        const newOtp = [...otp];
        newOtp[index] = value.slice(-1);
        setOtp(newOtp);
        if (value && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
    };

    const handleOtpPaste = (e: React.ClipboardEvent) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (pasted.length > 0) {
            const newOtp = [...otp];
            pasted.split('').forEach((char, i) => { if (i < 6) newOtp[i] = char; });
            setOtp(newOtp);
            inputRefs.current[Math.min(pasted.length, 5)]?.focus();
        }
    };

    const handleCopySecret = async () => {
        await navigator.clipboard.writeText(secret);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleVerify = async () => {
        const code = otp.join('');
        if (code.length !== 6) {
            setError('Please enter the full 6-digit code');
            return;
        }

        setVerifying(true);
        setError('');

        const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
        if (challengeError) {
            setError(challengeError.message);
            setVerifying(false);
            return;
        }

        const { error: verifyError } = await supabase.auth.mfa.verify({
            factorId,
            challengeId: challenge.id,
            code,
        });

        if (verifyError) {
            setError(verifyError.message);
            setOtp(['', '', '', '', '', '']);
            inputRefs.current[0]?.focus();
            setVerifying(false);
        } else {
            // Hard redirect — React navigate can get blocked by AuthContext re-renders
            window.location.href = '/app/dashboard';
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
                <div className="w-8 h-8 border-3 border-purple-400/30 border-t-purple-400 rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 px-4 py-8">
            <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMyI+PHBhdGggZD0iTTM2IDE4YzEtMSAyLTIgMy0zIDEgMCAyIDEgMyAybDEgMmMwIDEtMSAyLTIgM2wtMyAzYy0xIDAtMi0xLTMtMmwtMS0yYzAtMSAxLTIgMi0zeiIvPjwvZz48L2c+PC9zdmc+')] opacity-30"></div>

            <div className="relative w-full max-w-md">
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg shadow-purple-500/30 mb-4">
                        <Smartphone className="w-8 h-8 text-white" />
                    </div>
                    <h1 className="text-3xl font-bold text-white">Set Up 2FA</h1>
                    <p className="text-purple-200/70 mt-2">Secure your account with an authenticator app</p>
                </div>

                <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 p-8 shadow-2xl">
                    {error && (
                        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-300 text-sm mb-5 flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            {error}
                        </div>
                    )}

                    {/* Step 1: QR Code */}
                    <div className="mb-6">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-violet-500/30 text-violet-300 text-xs font-bold">1</span>
                            <p className="text-sm font-medium text-purple-200">Scan QR code with your authenticator app</p>
                        </div>
                        <div className="flex justify-center bg-white rounded-xl p-4 mx-auto w-fit">
                            {qrCode.trimStart().startsWith('<svg') ? (
                                <div
                                    className="w-48 h-48 [&>svg]:w-full [&>svg]:h-full"
                                    dangerouslySetInnerHTML={{ __html: qrCode }}
                                />
                            ) : (
                                <img src={qrCode} alt="Scan this QR code" className="w-48 h-48" />
                            )}
                        </div>
                        <p className="text-xs text-purple-200/40 mt-3 text-center">
                            Use Google Authenticator, Microsoft Authenticator, or Authy
                        </p>
                    </div>

                    {/* Manual entry */}
                    <div className="mb-6">
                        <p className="text-xs text-purple-200/50 mb-2 text-center">Can't scan? Enter this key manually:</p>
                        <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                            <code className="text-sm text-emerald-400 font-mono flex-1 break-all select-all">{secret}</code>
                            <button
                                onClick={handleCopySecret}
                                className="shrink-0 p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                            >
                                {copied ? (
                                    <Check className="w-4 h-4 text-green-400" />
                                ) : (
                                    <Copy className="w-4 h-4 text-purple-300" />
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Step 2: Verify */}
                    <div className="mb-6">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-violet-500/30 text-violet-300 text-xs font-bold">2</span>
                            <p className="text-sm font-medium text-purple-200">Enter the 6-digit code from your app</p>
                        </div>
                        <div className="flex justify-center gap-3" onPaste={handleOtpPaste}>
                            {otp.map((digit, index) => (
                                <input
                                    key={index}
                                    ref={(el) => { inputRefs.current[index] = el; }}
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={1}
                                    value={digit}
                                    onChange={(e) => handleOtpChange(index, e.target.value)}
                                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                                    className="w-11 h-13 text-center text-lg font-bold bg-white/5 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
                                />
                            ))}
                        </div>
                    </div>

                    <button
                        onClick={handleVerify}
                        disabled={verifying || otp.join('').length !== 6}
                        className="w-full py-3 px-4 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-semibold rounded-xl shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {verifying ? (
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <>
                                <ShieldCheck className="w-5 h-5" />
                                Verify & Complete Setup
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
